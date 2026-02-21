const crypto = require('crypto');
const User = require('../models/User');
const Organization = require('../models/Organization');
const { sendEmail, emailTemplates } = require('../services/emailService');
const { logAction } = require('../services/auditService');

const generateTempPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  return Array.from(crypto.randomBytes(12))
    .map((b) => chars[b % chars.length])
    .join('');
};

// POST /api/users/manager
exports.createManager = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const orgId = req.user.organizationId;

    const existing = await User.findOne({ email: email.toLowerCase(), organizationId: orgId });
    if (existing) return res.status(409).json({ error: 'A user with this email already exists in your organization.' });

    const tempPassword = generateTempPassword();
    const manager = await User.create({
      organizationId: orgId,
      name,
      email,
      password: tempPassword,
      role: 'manager',
      isEmailVerified: true,
      isTemporaryPassword: true,
    });

    const org = await Organization.findById(orgId);
    const loginUrl = `${process.env.CLIENT_URL}/login`;
    const template = emailTemplates.welcomeCredentials(name, email, tempPassword, loginUrl, org.name);

    try {
      await sendEmail({ to: email, ...template });
    } catch (emailErr) {
      console.error('Manager welcome email failed:', emailErr.message);
    }

    await logAction(req, {
      action: 'user_created',
      targetType: 'user',
      targetId: manager._id,
      targetName: manager.name,
      details: { role: 'manager', email },
    });

    res.status(201).json({ message: 'Manager created successfully.', user: manager.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// POST /api/users/employee
exports.createEmployee = async (req, res, next) => {
  try {
    const { name, email, managerId } = req.body;
    const orgId = req.user.organizationId;

    const manager = await User.findOne({ _id: managerId, organizationId: orgId, role: 'manager' });
    if (!manager) return res.status(404).json({ error: 'Manager not found in your organization.' });

    const existing = await User.findOne({ email: email.toLowerCase(), organizationId: orgId });
    if (existing) return res.status(409).json({ error: 'A user with this email already exists.' });

    const tempPassword = generateTempPassword();
    const employee = await User.create({
      organizationId: orgId,
      name,
      email,
      password: tempPassword,
      role: 'employee',
      managerId: manager._id,
      isEmailVerified: true,
      isTemporaryPassword: true,
    });

    const org = await Organization.findById(orgId);
    const loginUrl = `${process.env.CLIENT_URL}/login`;
    const template = emailTemplates.welcomeCredentials(name, email, tempPassword, loginUrl, org.name);

    try {
      await sendEmail({ to: email, ...template });
    } catch (emailErr) {
      console.error('Employee welcome email failed:', emailErr.message);
    }

    await logAction(req, {
      action: 'user_created',
      targetType: 'user',
      targetId: employee._id,
      targetName: employee.name,
      details: { role: 'employee', email, managerId },
    });

    res.status(201).json({ message: 'Employee created successfully.', user: employee.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// GET /api/users
exports.getUsers = async (req, res, next) => {
  try {
    const { role, managerId, search, page = 1, limit = 50 } = req.query;
    const orgId = req.user.organizationId;

    const filter = { organizationId: orgId };
    if (role) filter.role = role;
    if (managerId) filter.managerId = managerId;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    // Managers only see their employees
    if (req.user.role === 'manager') {
      filter.managerId = req.user._id;
      filter.role = 'employee';
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(filter).populate('managerId', 'name email').skip(skip).limit(parseInt(limit)).sort({ createdAt: -1 }),
      User.countDocuments(filter),
    ]);

    res.json({ users: users.map((u) => u.toSafeObject()), total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/:id
exports.updateUser = async (req, res, next) => {
  try {
    const { name, isActive, managerId, preferences } = req.body;
    const orgId = req.user.organizationId;

    const user = await User.findOne({ _id: req.params.id, organizationId: orgId });
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (name !== undefined) user.name = name;
    if (isActive !== undefined && req.user.role === 'admin') {
      user.isActive = isActive;
    }
    if (managerId !== undefined && req.user.role === 'admin') {
      user.managerId = managerId;
    }
    if (preferences !== undefined && req.user._id.toString() === user._id.toString()) {
      user.preferences = { ...user.preferences.toObject(), ...preferences };
    }

    await user.save();

    await logAction(req, {
      action: 'user_updated',
      targetType: 'user',
      targetId: user._id,
      targetName: user.name,
    });

    res.json({ user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id
exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, organizationId: req.user.organizationId }).populate('managerId', 'name email');
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};
