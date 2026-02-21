const cron = require('node-cron');
const Task = require('../models/Task');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { sendEmail, emailTemplates } = require('../services/emailService');

const sendDeadlineReminders = async () => {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const now = new Date();

    const overdueTasks = await Task.find({
      status: { $in: ['todo', 'in_progress'] },
      deadline: { $gte: now, $lte: tomorrow },
      deadlineReminderSent: false,
    })
      .populate('assignedTo', 'name email preferences')
      .populate('projectId', 'name');

    // Group tasks by assignee
    const tasksByUser = {};
    overdueTasks.forEach((task) => {
      const userId = task.assignedTo._id.toString();
      if (!tasksByUser[userId]) tasksByUser[userId] = { user: task.assignedTo, tasks: [] };
      tasksByUser[userId].tasks.push({
        title: task.title,
        projectName: task.projectId?.name || 'Unknown',
        deadline: task.deadline,
        id: task._id,
      });
    });

    const loginUrl = `${process.env.CLIENT_URL}/login`;
    const reminders = Object.values(tasksByUser);

    await Promise.allSettled(
      reminders.map(async ({ user, tasks }) => {
        if (!user.preferences?.emailNotifications) return;
        try {
          await sendEmail({
            to: user.email,
            ...emailTemplates.deadlineReminder(user.name, tasks, loginUrl),
          });
          // Mark reminder as sent
          await Task.updateMany(
            { _id: { $in: tasks.map((t) => t.id) } },
            { deadlineReminderSent: true }
          );
          console.log(`Deadline reminder sent to ${user.email} for ${tasks.length} task(s)`);
        } catch (err) {
          console.error(`Failed to send reminder to ${user.email}:`, err.message);
        }
      })
    );
  } catch (err) {
    console.error('Deadline reminder cron error:', err.message);
  }
};

const startCronJobs = () => {
  // Run every day at 8 AM
  cron.schedule('0 8 * * *', () => {
    console.log('[CRON] Running deadline reminders...');
    sendDeadlineReminders();
  });

  // Run every hour to catch any missed reminders
  cron.schedule('0 * * * *', () => {
    sendDeadlineReminders();
  });

  console.log('[CRON] Jobs scheduled: deadline reminders (daily at 8AM + hourly)');
};

module.exports = { startCronJobs, sendDeadlineReminders };
