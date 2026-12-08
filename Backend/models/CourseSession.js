const mongoose = require('mongoose');

const courseSessionSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
  instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  deliveryType: { type: String, enum: ['physical', 'online', 'hybrid'], required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  venue: { type: String, trim: true, maxlength: 300, default: '' },
  status: { type: String, enum: ['scheduled', 'cancelled', 'completed'], default: 'scheduled', index: true },
  attendanceCodeHash: { type: String, default: null, select: false },
  attendanceCodeExpiresAt: { type: Date, default: null },
  attendanceCodeGeneratedAt: { type: Date, default: null },
  materials: [{
    title: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, required: true, trim: true, maxlength: 2048 }
  }]
}, { timestamps: true });

courseSessionSchema.index({ course: 1, startAt: 1 });

module.exports = mongoose.model('CourseSession', courseSessionSchema);
