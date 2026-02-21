const express = require('express');
const router = express.Router();
const { uploadTaskAttachment, deleteTaskAttachment } = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const { upload } = require('../config/cloudinary');

router.use(protect);
router.post('/tasks/:taskId/attachments', upload.single('file'), uploadTaskAttachment);
router.delete('/tasks/:taskId/attachments/:attachmentId', deleteTaskAttachment);

module.exports = router;
