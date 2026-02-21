const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const PDFDocument = require('pdfkit');

// GET /api/analytics/overview
exports.getOverview = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const filter = { organizationId: orgId };

    if (req.user.role === 'manager') {
      const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');
      filter.projectId = { $in: myProjects };
    } else if (req.user.role === 'employee') {
      filter.assignedTo = req.user._id;
    }

    const [tasksByStatus, tasksByPriority, completedThisMonth, totalTasks, avgRating] = await Promise.all([
      Task.aggregate([{ $match: filter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Task.aggregate([{ $match: filter }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Task.countDocuments({
        ...filter,
        status: 'completed',
        updatedAt: { $gte: new Date(new Date().setDate(1)) },
      }),
      Task.countDocuments(filter),
      Task.aggregate([
        { $match: { ...filter, rating: { $ne: null } } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
    ]);

    let additionalStats = {};
    if (req.user.role === 'admin') {
      const [totalUsers, totalProjects, activeProjects] = await Promise.all([
        User.countDocuments({ organizationId: orgId, isActive: true }),
        Project.countDocuments({ organizationId: orgId }),
        Project.countDocuments({ organizationId: orgId, status: 'active' }),
      ]);
      additionalStats = { totalUsers, totalProjects, activeProjects };
    }

    res.json({
      tasksByStatus,
      tasksByPriority,
      completedThisMonth,
      totalTasks,
      avgRating: avgRating[0] || { avg: 0, count: 0 },
      ...additionalStats,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/analytics/tasks-over-time
exports.getTasksOverTime = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const { days = 30 } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const filter = { organizationId: orgId, createdAt: { $gte: since } };
    if (req.user.role === 'manager') {
      const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');
      filter.projectId = { $in: myProjects };
    } else if (req.user.role === 'employee') {
      filter.assignedTo = req.user._id;
    }

    const data = await Task.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' },
          },
          created: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
    ]);

    res.json({ data });
  } catch (err) {
    next(err);
  }
};

// GET /api/analytics/employee-performance
exports.getEmployeePerformance = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const filter = { organizationId: orgId };

    if (req.user.role === 'manager') {
      const myProjects = await Project.find({ assignedManagerId: req.user._id, organizationId: orgId }).distinct('_id');
      filter.projectId = { $in: myProjects };
    }

    const data = await Task.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          inReview: { $sum: { $cond: [{ $eq: ['$status', 'in_review'] }, 1, 0] } },
          avgRating: { $avg: '$rating' },
          totalHours: { $sum: '$hoursLogged' },
        },
      },
      {
        $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: 1, total: 1, completed: 1, inProgress: 1, inReview: 1,
          avgRating: 1, totalHours: 1,
          completionRate: { $multiply: [{ $divide: ['$completed', { $max: ['$total', 1] }] }, 100] },
          'user.name': 1, 'user.email': 1, 'user.avatar': 1,
        },
      },
      { $sort: { completionRate: -1 } },
    ]);

    res.json({ data });
  } catch (err) {
    next(err);
  }
};

// GET /api/analytics/project-stats
exports.getProjectStats = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const projectFilter = { organizationId: orgId };
    if (req.user.role === 'manager') projectFilter.assignedManagerId = req.user._id;

    const projects = await Project.find(projectFilter).populate('assignedManagerId', 'name');

    const projectIds = projects.map((p) => p._id);
    const taskStats = await Task.aggregate([
      { $match: { projectId: { $in: projectIds }, organizationId: orgId } },
      {
        $group: {
          _id: '$projectId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          overdue: {
            $sum: {
              $cond: [
                { $and: [{ $lt: ['$deadline', new Date()] }, { $ne: ['$status', 'completed'] }, { $ne: ['$status', 'cancelled'] }] },
                1, 0,
              ],
            },
          },
        },
      },
    ]);

    const statsMap = {};
    taskStats.forEach((s) => { statsMap[s._id.toString()] = s; });

    const data = projects.map((p) => ({
      project: p,
      stats: statsMap[p._id.toString()] || { total: 0, completed: 0, overdue: 0 },
    }));

    res.json({ data });
  } catch (err) {
    next(err);
  }
};

// GET /api/analytics/report/pdf
exports.downloadPdfReport = async (req, res, next) => {
  try {
    const orgId = req.user.organizationId;
    const Organization = require('../models/Organization');
    const org = await Organization.findById(orgId);

    const [totalTasks, completedTasks, projectCount, userCount] = await Promise.all([
      Task.countDocuments({ organizationId: orgId }),
      Task.countDocuments({ organizationId: orgId, status: 'completed' }),
      Project.countDocuments({ organizationId: orgId }),
      User.countDocuments({ organizationId: orgId, isActive: true }),
    ]);

    const tasksByStatus = await Task.aggregate([
      { $match: { organizationId: orgId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const recentTasks = await Task.find({ organizationId: orgId })
      .populate('assignedTo', 'name')
      .populate('projectId', 'name')
      .sort({ updatedAt: -1 })
      .limit(10);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="taskbridge-report-${Date.now()}.pdf"`);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);

    // Header
    doc.fillColor('#6366f1').fontSize(24).text('TaskBridge', 40, 40);
    doc.fillColor('#111827').fontSize(16).text(`${org.name} - Analytics Report`, 40, 70);
    doc.fillColor('#6b7280').fontSize(10).text(`Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 40, 95);
    doc.moveTo(40, 115).lineTo(555, 115).strokeColor('#e5e7eb').stroke();

    // Summary stats
    doc.fillColor('#111827').fontSize(14).text('Summary', 40, 130);
    const stats = [
      { label: 'Total Tasks', value: totalTasks },
      { label: 'Completed Tasks', value: completedTasks },
      { label: 'Completion Rate', value: `${totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}%` },
      { label: 'Total Projects', value: projectCount },
      { label: 'Active Users', value: userCount },
    ];

    let y = 155;
    stats.forEach((s, i) => {
      const x = 40 + (i % 3) * 175;
      if (i % 3 === 0 && i > 0) y += 60;
      doc.roundedRect(x, y, 160, 50, 6).fillColor('#f9fafb').fill();
      doc.fillColor('#374151').fontSize(9).text(s.label, x + 10, y + 8);
      doc.fillColor('#111827').fontSize(20).text(s.value.toString(), x + 10, y + 22);
    });

    y += 80;
    doc.moveTo(40, y).lineTo(555, y).strokeColor('#e5e7eb').stroke();

    // Task status breakdown
    doc.fillColor('#111827').fontSize(14).text('Tasks by Status', 40, y + 15);
    y += 40;
    tasksByStatus.forEach((s) => {
      const statusColors = { todo: '#6b7280', in_progress: '#3b82f6', in_review: '#f59e0b', completed: '#10b981', cancelled: '#ef4444' };
      doc.fillColor(statusColors[s._id] || '#6b7280').circle(55, y + 5, 5).fill();
      doc.fillColor('#374151').fontSize(11).text(`${s._id.replace('_', ' ')}: ${s.count}`, 70, y);
      y += 20;
    });

    y += 10;
    doc.moveTo(40, y).lineTo(555, y).strokeColor('#e5e7eb').stroke();

    // Recent tasks table
    doc.fillColor('#111827').fontSize(14).text('Recent Tasks', 40, y + 15);
    y += 40;
    doc.fillColor('#f3f4f6').rect(40, y, 515, 20).fill();
    doc.fillColor('#374151').fontSize(9)
      .text('Task', 45, y + 5)
      .text('Project', 225, y + 5)
      .text('Assigned To', 360, y + 5)
      .text('Status', 475, y + 5);

    y += 20;
    recentTasks.forEach((t, idx) => {
      if (y > 750) { doc.addPage(); y = 40; }
      if (idx % 2 === 0) doc.fillColor('#f9fafb').rect(40, y, 515, 18).fill();
      doc.fillColor('#374151').fontSize(8)
        .text(t.title.substring(0, 30), 45, y + 4)
        .text((t.projectId?.name || 'N/A').substring(0, 18), 225, y + 4)
        .text((t.assignedTo?.name || 'N/A').substring(0, 18), 360, y + 4)
        .text(t.status.replace('_', ' '), 475, y + 4);
      y += 18;
    });

    doc.end();
  } catch (err) {
    next(err);
  }
};
