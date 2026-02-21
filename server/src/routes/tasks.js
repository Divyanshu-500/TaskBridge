const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getTasks, getTask, createTask, updateTask, updateStatus,
  submitTask, approveTask, requestChanges, rateTask,
  addComment, getPendingApprovals, deleteTask
} = require('../controllers/taskController');

router.use(protect);
router.get('/', getTasks);
router.post('/', authorize('admin', 'manager'), createTask);
router.get('/pending-approvals', authorize('admin', 'manager'), getPendingApprovals);
router.get('/:id', getTask);
router.put('/:id', authorize('admin', 'manager'), updateTask);
router.patch('/:id/status', updateStatus);
router.delete('/:id', authorize('admin', 'manager'), deleteTask);
router.post('/:id/submit', authorize('employee'), submitTask);
router.post('/:id/approve', authorize('admin', 'manager'), approveTask);
router.post('/:id/request-changes', authorize('admin', 'manager'), requestChanges);
router.post('/:id/rate', authorize('admin', 'manager'), rateTask);
router.post('/:id/comments', addComment);

module.exports = router;
