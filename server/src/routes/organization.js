const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getOrganization, updateOrganization } = require('../controllers/organizationController');

router.use(protect);
router.get('/', getOrganization);
router.put('/', authorize('admin'), updateOrganization);

module.exports = router;
