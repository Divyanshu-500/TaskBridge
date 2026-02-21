const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['planning', 'active', 'on_hold', 'completed', 'cancelled'], default: 'active' },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  deadline: { type: Date },
  startDate: { type: Date, default: Date.now },
  tags: [{ type: String, trim: true }],
  progress: { type: Number, default: 0, min: 0, max: 100 },
  isArchived: { type: Boolean, default: false },
}, { timestamps: true });

projectSchema.index({ organizationId: 1, status: 1 });
projectSchema.index({ assignedManagerId: 1, organizationId: 1 });

module.exports = mongoose.model('Project', projectSchema);
