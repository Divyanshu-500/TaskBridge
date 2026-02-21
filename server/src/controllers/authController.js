const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { sendEmail, emailTemplates } = require('../services/emailService');
const { logAction } = require('../services/auditService');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, organizationId: user.organizationId, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

const generateSlug = (name) => {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').substring(0, 30) + '-' + crypto.randomBytes(3).toString('hex');
};

// POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, organizationName } = req.body;

    const existingOrg = await Organization.findOne({ 'members': { $exists: false } }); // just to init
    const slug = generateSlug(organizationName);

    const organization = await Organization.create({ name: organizationName, slug });

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(verificationToken).digest('hex');

      const user = await User.create({
        organizationId: organization._id,
        name,
        email,
        password,
        role: 'admin',
    isEmailVerified: true   // ✅ directly verified
  });

    // const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}&email=${email}`;
    // const template = emailTemplates.verifyEmail(name, verifyUrl);

    // try {
    //   await sendEmail({ to: email, ...template });
    // } catch (emailErr) {
    //   console.error('Verification email failed:', emailErr.message);
    // }

    res.status(201).json({
      message: 'Registration successful. Please check your email to verify your account.',
      userId: user._id,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-email
// POST /api/auth/verify-email
exports.verifyEmail = async (req, res, next) => {
  try {
    console.log("VERIFY EMAIL HIT");
    console.log("QUERY:", req.query);
    console.log("BODY:", req.body);
    const { token, email } = req.query;   // ✅ CHANGED

    if (!token || !email) {
      return res.status(400).json({ error: 'Verification token or email missing.' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      email: email.toLowerCase(),
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: Date.now() },
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired verification token.' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;

    await user.save();

    const jwtToken = generateToken(user);

    res.json({
      message: 'Email verified successfully.',
      token: jwtToken,
      user: user.toSafeObject(),
    });
  } catch (err) {
    console.error("Verify email error:", err);
    next(err);
  }
};

// POST /api/auth/resend-verification
exports.resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (user.isEmailVerified) return res.status(400).json({ error: 'Email already verified.' });

    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = crypto.createHash('sha256').update(verificationToken).digest('hex');
    user.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000;
    await user.save();

    const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}&email=${email}`;
    const template = emailTemplates.verifyEmail(user.name, verifyUrl);
    await sendEmail({ to: email, ...template });

    res.json({ message: 'Verification email resent.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase(), isActive: true }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // if (!user.isEmailVerified && user.role === 'admin') {
    //   return res.status(403).json({ error: 'Please verify your email address first.', code: 'EMAIL_NOT_VERIFIED' });
    // }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const org = await Organization.findById(user.organizationId);
    const token = generateToken(user);

    await logAction({ user, ip: req.ip, headers: req.headers }, {
      action: 'user_login',
      targetType: 'auth',
      targetId: user._id,
      targetName: user.email,
    });

    res.json({
      token,
      user: user.toSafeObject(),
      organization: org,
      requiresPasswordChange: user.isTemporaryPassword,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/change-password
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.isTemporaryPassword = false;
    await user.save();

    await logAction(req, {
      action: 'password_changed',
      targetType: 'auth',
      targetId: user._id,
      targetName: user.email,
    });

    const token = generateToken(user);
    res.json({ message: 'Password changed successfully.', token, user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const org = await Organization.findById(user.organizationId);
    res.json({ user: user.toSafeObject(), organization: org });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/preferences
exports.updatePreferences = async (req, res, next) => {
  try {
    const { darkMode, emailNotifications } = req.body;
    const update = {};
    if (typeof darkMode === 'boolean') update['preferences.darkMode'] = darkMode;
    if (typeof emailNotifications === 'boolean') update['preferences.emailNotifications'] = emailNotifications;

    const user = await require('../models/User').findByIdAndUpdate(req.user._id, { $set: update }, { new: true });
    res.json({ success: true, user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
};
