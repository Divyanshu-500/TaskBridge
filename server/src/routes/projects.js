const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getProjects, getProject, createProject, updateProject, deleteProject
} = require('../controllers/projectController');

router.use(protect);
router.get('/', getProjects);
router.post('/', authorize('admin'), createProject);
router.get('/:id', getProject);
router.put('/:id', authorize('admin', 'manager'), updateProject);
router.delete('/:id', authorize('admin'), deleteProject);

module.exports = router;
