const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getNotifications, markRead, deleteNotification } = require('../controllers/notificationController');

router.use(protect);
router.get('/', getNotifications);
// Mark specific notification as read
router.patch('/:id/read', async (req, res, next) => {
  req.body = { ids: [req.params.id] };
  return markRead(req, res, next);
});
// Mark all as read
router.patch('/read-all', (req, res, next) => {
  req.body = { ids: 'all' };
  return markRead(req, res, next);
});
router.delete('/:id', deleteNotification);

module.exports = router;
