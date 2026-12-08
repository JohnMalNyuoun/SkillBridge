const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  session: { type: mongoose.Schema.Types.ObjectId, ref: 'CourseSession', required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
  youth: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
  status: { type: String, enum: ['present', 'late', 'absent', 'excused'], required: true },
  method: { type: String, enum: ['code', 'manual', 'correction'], required: true },
  checkedInAt: { type: Date, default: null },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note: { type: String, trim: true, maxlength: 1000, default: '' },
  correctedAt: { type: Date, default: null }
}, { timestamps: true });

attendanceSchema.index({ session: 1, youth: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
