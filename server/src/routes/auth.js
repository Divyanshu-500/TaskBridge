const express = require('express');
const router = express.Router();
const {
  register, verifyEmail, login, changePassword, getMe, resendVerification, updatePreferences
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
// router.post('/verify-email/:token', verifyEmail);
router.get('/verify-email', verifyEmail);
router.post('/verify-email', verifyEmail);
router.post('/login', login);
router.post('/resend-verification', resendVerification);
router.get('/me', protect, getMe);
router.post('/change-password', protect, changePassword);
router.put('/preferences', protect, updatePreferences);

module.exports = router;
