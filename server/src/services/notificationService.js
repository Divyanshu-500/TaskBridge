const Notification = require('../models/Notification');
const { emitToUser } = require('../config/socket');

const createNotification = async (io, data) => {
  const notification = await Notification.create(data);
  const populated = await notification.populate([
    { path: 'sender', select: 'name avatar role' },
  ]);
  emitToUser(io, data.recipient.toString(), 'notification:new', populated);
  return populated;
};

const createTaskSubmittedNotification = async (io, { task, employee, manager, project }) => {
  return createNotification(io, {
    organizationId: task.organizationId,
    recipient: manager._id,
    sender: employee._id,
    type: 'task_submitted',
    title: 'Task Submitted for Review',
    message: `${employee.name} submitted "${task.title}" for review`,
    link: `/tasks/${task._id}`,
    taskId: task._id,
    projectId: project._id,
  });
};

const createTaskApprovedNotification = async (io, { task, employee, manager }) => {
  return createNotification(io, {
    organizationId: task.organizationId,
    recipient: employee._id,
    sender: manager._id,
    type: 'task_approved',
    title: 'Task Approved',
    message: `${manager.name} approved your task "${task.title}"`,
    link: `/tasks/${task._id}`,
    taskId: task._id,
    projectId: task.projectId,
  });
};

const createTaskChangesRequestedNotification = async (io, { task, employee, manager }) => {
  return createNotification(io, {
    organizationId: task.organizationId,
    recipient: employee._id,
    sender: manager._id,
    type: 'task_changes_requested',
    title: 'Revision Requested',
    message: `${manager.name} requested changes to "${task.title}"`,
    link: `/tasks/${task._id}`,
    taskId: task._id,
    projectId: task.projectId,
  });
};

const createMentionNotifications = async (io, { comment, mentionedUsers, task, author }) => {
  const promises = mentionedUsers.map((userId) =>
    createNotification(io, {
      organizationId: task.organizationId,
      recipient: userId,
      sender: author._id,
      type: 'task_mention',
      title: 'You were mentioned',
      message: `${author.name} mentioned you in a comment on "${task.title}"`,
      link: `/tasks/${task._id}`,
      taskId: task._id,
      projectId: task.projectId,
    })
  );
  return Promise.all(promises);
};

const createTaskAssignedNotification = async (io, { task, employee, manager, project }) => {
  return createNotification(io, {
    organizationId: task.organizationId,
    recipient: employee._id,
    sender: manager._id,
    type: 'task_assigned',
    title: 'New Task Assigned',
    message: `${manager.name} assigned you "${task.title}" in ${project.name}`,
    link: `/tasks/${task._id}`,
    taskId: task._id,
    projectId: project._id,
  });
};

const createTaskRatedNotification = async (io, { task, employee, manager, rating }) => {
  return createNotification(io, {
    organizationId: task.organizationId,
    recipient: employee._id,
    sender: manager._id,
    type: 'task_rated',
    title: 'Task Rated',
    message: `${manager.name} rated your task "${task.title}" ${rating}/5 stars`,
    link: `/tasks/${task._id}`,
    taskId: task._id,
    projectId: task.projectId,
  });
};

module.exports = {
  createNotification,
  createTaskSubmittedNotification,
  createTaskApprovedNotification,
  createTaskChangesRequestedNotification,
  createMentionNotifications,
  createTaskAssignedNotification,
  createTaskRatedNotification,
};
