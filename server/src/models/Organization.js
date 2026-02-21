const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  branding: {
    primaryColor: { type: String, default: '#6366f1' },
    secondaryColor: { type: String, default: '#8b5cf6' },
    logoUrl: { type: String, default: '' },
  },
  settings: {
    allowEmployeeSelfAssign: { type: Boolean, default: false },
    taskRatingEnabled: { type: Boolean, default: true },
    deadlineReminderDays: { type: Number, default: 1 },
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Organization', organizationSchema);
