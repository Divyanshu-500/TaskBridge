const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Task = require('../models/Task');
const { cloudinary, upload } = require('../config/cloudinary');
const { logAction } = require('../services/auditService');

router.post('/task/:taskId', protect, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided.' });
    }

    const task = await Task.findOne({ _id: req.params.taskId, organizationId: req.user.organizationId });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const attachment = {
      url: req.file.path,
      publicId: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
    };

    task.attachments.push(attachment);
    await task.save();

    await logAction(req, {
      action: 'file_uploaded',
      entityType: 'task',
      entityId: task._id,
      entityName: task.title,
      details: { fileName: req.file.originalname, fileSize: req.file.size }
    });

    res.status(201).json({ success: true, attachment: task.attachments[task.attachments.length - 1] });
  } catch (error) {
    next(error);
  }
});

router.delete('/task/:taskId/:attachmentId', protect, async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.taskId, organizationId: req.user.organizationId });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const attachment = task.attachments.id(req.params.attachmentId);
    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Attachment not found.' });
    }

    if (attachment.publicId) {
      try {
        const resourceType = attachment.mimeType?.startsWith('image/') ? 'image' : 'raw';
        await cloudinary.uploader.destroy(attachment.publicId, { resource_type: resourceType });
      } catch (cloudErr) {
        console.error('Cloudinary delete error:', cloudErr.message);
      }
    }

    task.attachments.pull(req.params.attachmentId);
    await task.save();

    res.json({ success: true, message: 'Attachment deleted.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
