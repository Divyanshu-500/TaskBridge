const Task = require('../models/Task');

exports.uploadTaskAttachment = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.taskId, organizationId: orgId });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const attachment = {
      url: req.file.path,
      publicId: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user._id,
    };

    task.attachments.push(attachment);
    await task.save();

    res.status(201).json({
      attachment: task.attachments[task.attachments.length - 1],
      message: 'File uploaded successfully.',
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteTaskAttachment = async (req, res, next) => {
  try {
    const { cloudinary } = require('../config/cloudinary');
    const orgId = req.user.organizationId;
    const task = await Task.findOne({ _id: req.params.taskId, organizationId: orgId });
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) return res.status(404).json({ error: 'Attachment not found.' });

    // Only uploader, manager or admin can delete
    if (
      attachment.uploadedBy.toString() !== req.user._id.toString() &&
      req.user.role === 'employee'
    ) {
      return res.status(403).json({ error: 'Cannot delete another user\'s attachment.' });
    }

    try {
      await cloudinary.uploader.destroy(attachment.publicId, { resource_type: 'raw' });
    } catch {
      // Continue even if cloudinary delete fails
    }

    task.attachments.pull(req.params.attachmentId);
    await task.save();

    res.json({ message: 'Attachment deleted.' });
  } catch (err) {
    next(err);
  }
};
