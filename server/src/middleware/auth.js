const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User not found or deactivated.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: `Access denied. Required role(s): ${roles.join(', ')}.` });
  }
  next();
};

const requireEmailVerified = (req, res, next) => {
  if (!req.user.isEmailVerified) {
    return res.status(403).json({ error: 'Please verify your email address before proceeding.' });
  }
  next();
};

const requirePasswordChanged = (req, res, next) => {
  if (req.user.isTemporaryPassword) {
    return res.status(403).json({ error: 'Please change your temporary password before proceeding.', code: 'TEMP_PASSWORD' });
  }
  next();
};

module.exports = { protect, authorize, requireEmailVerified, requirePasswordChanged };
