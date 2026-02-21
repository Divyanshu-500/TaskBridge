const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getOverview, getTasksOverTime, getEmployeePerformance, getProjectStats, downloadPdfReport
} = require('../controllers/analyticsController');

router.use(protect);
router.get('/overview', getOverview);
router.get('/tasks-over-time', getTasksOverTime);
router.get('/employee-performance', authorize('admin', 'manager'), getEmployeePerformance);
router.get('/project-stats', getProjectStats);
router.get('/report/pdf', authorize('admin', 'manager'), downloadPdfReport);

module.exports = router;
