const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const { logAction } = require('../services/auditService');

// POST /api/projects
exports.createProject = async (req, res, next) => {
  try {
    const { name, description, assignedManagerId, deadline, startDate, priority, tags } = req.body;
    const orgId = req.user.organizationId;

    const manager = await User.findOne({ _id: assignedManagerId, organizationId: orgId, role: 'manager' });
    if (!manager) return res.status(404).json({ error: 'Manager not found.' });

    const project = await Project.create({
      organizationId: orgId,
      name,
      description,
      assignedManagerId: manager._id,
      deadline,
      startDate,
      priority,
      tags,
      createdBy: req.user._id,
    });

    await logAction(req, {
      action: 'project_created',
      targetType: 'project',
      targetId: project._id,
      targetName: project.name,
    });

    const populated = await project.populate([
      { path: 'assignedManagerId', select: 'name email avatar' },
      { path: 'createdBy', select: 'name email' },
    ]);

    res.status(201).json({ project: populated });
  } catch (err) {
    next(err);
  }
};

// GET /api/projects
exports.getProjects = async (req, res, next) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const orgId = req.user.organizationId;

    const filter = { organizationId: orgId, isArchived: false };
    if (status) filter.status = status;
    if (search) filter.name = { $regex: search, $options: 'i' };

    if (req.user.role === 'manager') {
      filter.assignedManagerId = req.user._id;
    } else if (req.user.role === 'employee') {
      const tasks = await Task.find({ assignedTo: req.user._id, organizationId: orgId }).distinct('projectId');
      filter._id = { $in: tasks };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate('assignedManagerId', 'name email avatar')
        .populate('createdBy', 'name email')
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 }),
      Project.countDocuments(filter),
    ]);

    res.json({ projects, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    next(err);
  }
};

// GET /api/projects/:id
exports.getProject = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const project = await Project.findOne({ _id: req.params.id, organizationId: orgId })
      .populate('assignedManagerId', 'name email avatar')
      .populate('createdBy', 'name email');

    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const taskStats = await Task.aggregate([
      { $match: { projectId: project._id, organizationId: orgId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.json({ project, taskStats });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/projects/:id
exports.updateProject = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const project = await Project.findOne({ _id: req.params.id, organizationId: orgId });
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    if (req.user.role === 'manager' && project.assignedManagerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not assigned to this project.' });
    }

    const allowedFields = ['name', 'description', 'status', 'priority', 'deadline', 'tags', 'isArchived'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) project[field] = req.body[field];
    });

    if (req.body.assignedManagerId && req.user.role === 'admin') {
      project.assignedManagerId = req.body.assignedManagerId;
    }

    await project.save();

    await logAction(req, {
      action: 'project_updated',
      targetType: 'project',
      targetId: project._id,
      targetName: project.name,
    });

    const populated = await project.populate([
      { path: 'assignedManagerId', select: 'name email avatar' },
      { path: 'createdBy', select: 'name email' },
    ]);

    res.json({ project: populated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/projects/:id
exports.deleteProject = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const project = await Project.findOne({ _id: req.params.id, organizationId: orgId });
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    await Task.deleteMany({ projectId: project._id });
    await project.deleteOne();

    await logAction(req, {
      action: 'project_deleted',
      targetType: 'project',
      targetId: project._id,
      targetName: project.name,
    });

    res.json({ message: 'Project and all associated tasks deleted.' });
  } catch (err) {
    next(err);
  }
};
