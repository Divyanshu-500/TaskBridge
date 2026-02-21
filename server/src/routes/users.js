const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getUsers, getUser, createManager, createEmployee, updateUser
} = require('../controllers/userController');

router.use(protect);
router.get('/', authorize('admin', 'manager'), getUsers);
router.post('/managers', authorize('admin'), createManager);
router.post('/employees', authorize('admin', 'manager'), createEmployee);
router.get('/:id', authorize('admin', 'manager'), getUser);
router.put('/:id', authorize('admin'), updateUser);

module.exports = router;
