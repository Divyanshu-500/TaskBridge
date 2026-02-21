const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  uploadedAt: { type: Date, default: Date.now },
}, { _id: true });

const commentSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true },
  mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isEdited: { type: Boolean, default: false },
  editedAt: { type: Date },
}, { timestamps: true });

const submissionSchema = new mongoose.Schema({
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  submittedAt: { type: Date, default: Date.now },
  note: { type: String, trim: true, default: '' },
  hoursLogged: { type: Number, default: 0, min: 0 },
  reviewedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewNote: { type: String, trim: true },
  action: { type: String, enum: ['approved', 'changes_requested'] },
}, { _id: true });

const taskSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  status: {
    type: String,
    enum: ['todo', 'in_progress', 'in_review', 'completed', 'cancelled'],
    default: 'todo',
  },
  priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  deadline: { type: Date },
  estimatedHours: { type: Number, default: 0, min: 0 },
  hoursLogged: { type: Number, default: 0, min: 0 },
  rating: { type: Number, min: 1, max: 5, default: null },
  ratingNote: { type: String, trim: true, default: '' },
  ratedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  ratedAt: { type: Date },
  submissions: [submissionSchema],
  latestSubmission: submissionSchema,
  revisionNote: { type: String, trim: true, default: '' },
  comments: [commentSchema],
  attachments: [attachmentSchema],
  tags: [{ type: String, trim: true }],
  position: { type: Number, default: 0 },
  deadlineReminderSent: { type: Boolean, default: false },
}, { timestamps: true });

taskSchema.index({ organizationId: 1, status: 1 });
taskSchema.index({ assignedTo: 1, organizationId: 1 });
taskSchema.index({ projectId: 1, status: 1 });

// Auto-update project progress when task status changes
taskSchema.post('save', async function () {
  const Task = this.constructor;
  const Project = mongoose.model('Project');
  const tasks = await Task.find({ projectId: this.projectId, status: { $ne: 'cancelled' } });
  if (tasks.length === 0) return;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const progress = Math.round((completed / tasks.length) * 100);
  await Project.findByIdAndUpdate(this.projectId, { progress });
});

module.exports = mongoose.model('Task', taskSchema);
