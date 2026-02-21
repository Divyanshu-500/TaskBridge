const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { logAction } = require('../services/auditService');
const { sendEmail, emailTemplates } = require('../services/emailService');
const {
  createTaskSubmittedNotification,
  createTaskApprovedNotification,
  createTaskChangesRequestedNotification,
  createMentionNotifications,
  createTaskAssignedNotification,
  createTaskRatedNotification,
} = require('../services/notificationService');
const { emitToTask } = require('../config/socket');

const VALID_TRANSITIONS = {
  admin: ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'],
  manager: ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'],
  employee: {
    todo: ['in_progress'],
    in_progress: ['in_review'],
    in_review: [],
    completed: [],
    cancelled: [],
  },
};

const canTransition = (role, currentStatus, newStatus) => {
  if (role === 'admin' || role === 'manager') return true;
  if (role === 'employee') {
    const allowed = VALID_TRANSITIONS.employee[currentStatus] || [];
    return allowed.includes(newStatus);
  }
  return false;
};

// POST /api/tasks
exports.createTask = async (req, res, next) => {
  try {
    const { projectId, title, description, assignedTo, deadline, priority, estimatedHours, tags } = req.body;
    const orgId = req.user.organizationId;

    const project = await Project.findOne({ _id: projectId, organizationId: orgId });
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    if (req.user.role === 'manager' && project.assignedManagerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not assigned to this project.' });
    }

    const employee = await User.findOne({ _id: assignedTo, organizationId: orgId, role: 'employee' });
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    const task = await Task.create({
      organizationId: orgId,
      projectId,
      title,
      description,
      assignedTo: employee._id,
      createdBy: req.user._id,
      deadline,
      priority,
      estimatedHours,
      tags,
    });

    await createTaskAssignedNotification(req.io, {
      task,
      employee,
      manager: req.user,
      project,
    });

    await logAction(req, {
      action: 'task_created',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { projectId, assignedTo },
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'name');

    res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
};

// GET /api/tasks
exports.getTasks = async (req, res, next) => {
  try {
    const { projectId, status, assignedTo, priority, search, page = 1, limit = 50 } = req.query;
    const orgId = req.user.organizationId;

    const filter = { organizationId: orgId };
    if (projectId) filter.projectId = projectId;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (search) filter.title = { $regex: search, $options: 'i' };

    if (req.user.role === 'employee') {
      filter.assignedTo = req.user._id;
    } else if (req.user.role === 'manager') {
      if (assignedTo) filter.assignedTo = assignedTo;
      const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');
      filter.projectId = { $in: myProjects };
    } else if (assignedTo) {
      filter.assignedTo = assignedTo;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('assignedTo', 'name email avatar')
        .populate('createdBy', 'name email')
        .populate('projectId', 'name status')
        .populate('comments.author', 'name email avatar')
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 }),
      Task.countDocuments(filter),
    ]);

    res.json({ tasks, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    next(err);
  }
};

// GET /api/tasks/:id
exports.getTask = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId })
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('projectId', 'name status assignedManagerId')
      .populate('comments.author', 'name email avatar')
      .populate('comments.mentions', 'name email')
      .populate('ratedBy', 'name email');

    if (!task) return res.status(404).json({ error: 'Task not found.' });
    res.json({ task });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/tasks/:id
exports.updateTask = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const { status, title, description, priority, deadline, estimatedHours, tags } = req.body;

    if (status && status !== task.status) {
      if (!canTransition(req.user.role, task.status, status)) {
        return res.status(403).json({ error: `Cannot transition task from ${task.status} to ${status} as ${req.user.role}.` });
      }
      const previousStatus = task.status;
      task.status = status;

      await logAction(req, {
        action: 'task_status_changed',
        targetType: 'task',
        targetId: task._id,
        targetName: task.title,
        details: { from: previousStatus, to: status },
      });
    }

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (priority !== undefined) task.priority = priority;
    if (deadline !== undefined) task.deadline = deadline;
    if (estimatedHours !== undefined) task.estimatedHours = estimatedHours;
    if (tags !== undefined) task.tags = tags;

    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'name');

    emitToTask(req.io, task._id.toString(), 'task:updated', populated);
    res.json({ task: populated });
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks/:id/submit
exports.submitTask = async (req, res, next) => {
  try {
    const { note, hoursLogged } = req.body;
    const orgId = req.user.organizationId;

    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId, assignedTo: req.user._id });
    if (!task) return res.status(404).json({ error: 'Task not found or not assigned to you.' });

    if (!['todo', 'in_progress'].includes(task.status)) {
      return res.status(400).json({ error: `Cannot submit a task with status: ${task.status}` });
    }

    const submission = {
      submittedBy: req.user._id,
      submittedAt: new Date(),
      note: note || '',
      hoursLogged: parseFloat(hoursLogged) || 0,
    };

    task.submissions.push(submission);
    task.latestSubmission = submission;
    task.status = 'in_review';
    task.hoursLogged = (task.hoursLogged || 0) + (parseFloat(hoursLogged) || 0);
    task.revisionNote = '';
    await task.save();

    const project = await Project.findById(task.projectId);
    const manager = await User.findById(project.assignedManagerId);

    await createTaskSubmittedNotification(req.io, {
      task,
      employee: req.user,
      manager,
      project,
    });

    const taskUrl = `${process.env.CLIENT_URL}/tasks/${task._id}`;
    try {
      await sendEmail({
        to: manager.email,
        ...emailTemplates.taskSubmitted(manager.name, req.user.name, task.title, project.name, hoursLogged || 0, taskUrl),
      });
    } catch (e) {
      console.error('Task submitted email failed:', e.message);
    }

    await logAction(req, {
      action: 'task_submitted',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { note, hoursLogged, projectName: project.name },
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'name');

    emitToTask(req.io, task._id.toString(), 'task:submitted', populated);
    res.json({ task: populated, message: 'Task submitted for review.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks/:id/approve
exports.approveTask = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId, status: 'in_review' });
    if (!task) return res.status(404).json({ error: 'Task not found or not in review.' });

    const project = await Project.findById(task.projectId);
    if (req.user.role === 'manager' && project.assignedManagerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not the manager of this project.' });
    }

    if (task.latestSubmission) {
      task.latestSubmission.reviewedAt = new Date();
      task.latestSubmission.reviewedBy = req.user._id;
      task.latestSubmission.action = 'approved';
      // Update the submission in the array too
      const lastIdx = task.submissions.length - 1;
      if (lastIdx >= 0) {
        task.submissions[lastIdx].reviewedAt = new Date();
        task.submissions[lastIdx].reviewedBy = req.user._id;
        task.submissions[lastIdx].action = 'approved';
      }
    }

    task.status = 'completed';
    task.revisionNote = '';
    await task.save();

    const employee = await User.findById(task.assignedTo);

    await createTaskApprovedNotification(req.io, { task, employee, manager: req.user });

    try {
      await sendEmail({
        to: employee.email,
        ...emailTemplates.taskApproved(employee.name, task.title, project.name, ''),
      });
    } catch (e) {
      console.error('Task approved email failed:', e.message);
    }

    await logAction(req, {
      action: 'task_approved',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { employeeName: employee.name, projectName: project.name },
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'name');

    emitToTask(req.io, task._id.toString(), 'task:approved', populated);
    res.json({ task: populated, message: 'Task approved.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks/:id/request-changes
exports.requestChanges = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'A reason is required for requesting changes.' });
    }

    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId, status: 'in_review' });
    if (!task) return res.status(404).json({ error: 'Task not found or not in review.' });

    const project = await Project.findById(task.projectId);
    if (req.user.role === 'manager' && project.assignedManagerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not the manager of this project.' });
    }

    if (task.latestSubmission) {
      task.latestSubmission.reviewedAt = new Date();
      task.latestSubmission.reviewedBy = req.user._id;
      task.latestSubmission.reviewNote = reason;
      task.latestSubmission.action = 'changes_requested';
      const lastIdx = task.submissions.length - 1;
      if (lastIdx >= 0) {
        task.submissions[lastIdx].reviewedAt = new Date();
        task.submissions[lastIdx].reviewedBy = req.user._id;
        task.submissions[lastIdx].reviewNote = reason;
        task.submissions[lastIdx].action = 'changes_requested';
      }
    }

    task.status = 'in_progress';
    task.revisionNote = reason;
    await task.save();

    const employee = await User.findById(task.assignedTo);

    await createTaskChangesRequestedNotification(req.io, { task, employee, manager: req.user });

    try {
      await sendEmail({
        to: employee.email,
        ...emailTemplates.taskChangesRequested(employee.name, task.title, project.name, reason),
      });
    } catch (e) {
      console.error('Changes requested email failed:', e.message);
    }

    await logAction(req, {
      action: 'task_changes_requested',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { reason, employeeName: employee.name },
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email')
      .populate('projectId', 'name');

    emitToTask(req.io, task._id.toString(), 'task:changes_requested', populated);
    res.json({ task: populated, message: 'Changes requested.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks/:id/rate
exports.rateTask = async (req, res, next) => {
  try {
    const { rating, ratingNote } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }

    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId, status: 'completed' });
    if (!task) return res.status(404).json({ error: 'Task not found or not completed.' });

    task.rating = parseInt(rating);
    task.ratingNote = ratingNote || '';
    task.ratedBy = req.user._id;
    task.ratedAt = new Date();
    await task.save();

    const employee = await User.findById(task.assignedTo);
    await createTaskRatedNotification(req.io, { task, employee, manager: req.user, rating: task.rating });

    await logAction(req, {
      action: 'task_rated',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { rating, ratingNote },
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email avatar')
      .populate('ratedBy', 'name email');

    res.json({ task: populated });
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks/:id/comments
exports.addComment = async (req, res, next) => {
  try {
    const { text, mentions = [] } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: 'Comment text is required.' });

    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const validMentions = await User.find({ _id: { $in: mentions }, organizationId: orgId }).distinct('_id');

    task.comments.push({
      author: req.user._id,
      text: text.trim(),
      mentions: validMentions,
    });
    await task.save();

    if (validMentions.length > 0) {
      await createMentionNotifications(req.io, {
        comment: task.comments[task.comments.length - 1],
        mentionedUsers: validMentions,
        task,
        author: req.user,
      });
    }

    await logAction(req, {
      action: 'task_comment_added',
      targetType: 'task',
      targetId: task._id,
      targetName: task.title,
      details: { mentionsCount: validMentions.length },
    });

    const populated = await Task.findById(task._id)
      .populate('comments.author', 'name email avatar')
      .populate('comments.mentions', 'name email');

    const latestComment = populated.comments[populated.comments.length - 1];
    emitToTask(req.io, task._id.toString(), 'task:comment_added', latestComment);

    res.status(201).json({ comment: latestComment });
  } catch (err) {
    next(err);
  }
};

// GET /api/tasks/pending-approvals
exports.getPendingApprovals = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');

    const tasks = await Task.find({
      organizationId: orgId,
      projectId: { $in: myProjects },
      status: 'in_review',
    })
      .populate('assignedTo', 'name email avatar')
      .populate('projectId', 'name')
      .sort({ updatedAt: -1 });

    res.json({ tasks });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/tasks/:id
exports.deleteTask = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.id, organizationId: orgId });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    await task.deleteOne();
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/tasks/:id/status - Kanban drag and drop
exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    
    const ALLOWED = {
      employee: { todo: ['in_progress'], in_progress: [], in_review: [], completed: [] },
      manager: { todo: ['in_progress', 'in_review', 'completed'], in_progress: ['todo', 'in_review', 'completed'], in_review: ['in_progress', 'completed'], completed: ['in_progress'] },
      admin: { todo: ['in_progress', 'in_review', 'completed'], in_progress: ['todo', 'in_review', 'completed'], in_review: ['in_progress', 'completed'], completed: ['in_progress'] },
    };

    const task = await Task.findOne({ _id: req.params.id, organizationId: req.user.organizationId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found.' });

    const roleTransitions = ALLOWED[req.user.role];
    if (!roleTransitions || !roleTransitions[task.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition from '${task.status}' to '${status}' as ${req.user.role}.`
      });
    }

    if (req.user.role === 'employee' && status === 'in_review') {
      return res.status(400).json({ success: false, message: 'Please use the Submit for Review button.' });
    }

    const prevStatus = task.status;
    task.status = status;
    await task.save();

    await logAction(req, {
      action: 'task_status_changed',
      entityType: 'task',
      entityId: task._id,
      entityName: task.title,
      details: { from: prevStatus, to: status }
    });

    const populated = await task.populate([
      { path: 'assignedTo', select: 'name email avatar' },
      { path: 'projectId', select: 'name' },
    ]);

    emitToTask(req.io, task._id.toString(), 'task:status_changed', { task: populated });

    res.json({ success: true, task: populated });
  } catch (error) {
    next(error);
  }
};
