const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');

exports.globalSearch = async (req, res, next) => {
  try {
    const { q, limit = 10 } = req.query;
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    }

    const orgId = req.user.organizationId;
    const regex = { $regex: q.trim(), $options: 'i' };
    const lim = Math.min(parseInt(limit), 20);

    const taskFilter = { organizationId: orgId, $or: [{ title: regex }, { description: regex }] };
    const projectFilter = { organizationId: orgId, isArchived: false, $or: [{ name: regex }, { description: regex }] };
    const userFilter = { organizationId: orgId, isActive: true, $or: [{ name: regex }, { email: regex }] };

    if (req.user.role === 'employee') {
      taskFilter.assignedTo = req.user._id;
    } else if (req.user.role === 'manager') {
      const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');
      taskFilter.projectId = { $in: myProjects };
      projectFilter.assignedManagerId = req.user._id;
      userFilter.managerId = req.user._id;
    }

    const [tasks, projects, users] = await Promise.all([
      Task.find(taskFilter)
        .populate('assignedTo', 'name')
        .populate('projectId', 'name')
        .select('title status priority deadline assignedTo projectId')
        .limit(lim),
      Project.find(projectFilter)
        .populate('assignedManagerId', 'name')
        .select('name status priority deadline assignedManagerId')
        .limit(lim),
      req.user.role !== 'employee'
        ? User.find(userFilter).select('name email role avatar').limit(lim)
        : [],
    ]);

    res.json({
      tasks: tasks.map((t) => ({ ...t.toObject(), type: 'task' })),
      projects: projects.map((p) => ({ ...p.toObject(), type: 'project' })),
      users: users.map((u) => ({ ...u.toSafeObject(), type: 'user' })),
      total: tasks.length + projects.length + users.length,
    });
  } catch (err) {
    next(err);
  }
};
