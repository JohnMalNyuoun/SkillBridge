const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  youth: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
  template: { type: mongoose.Schema.Types.ObjectId, ref: 'CertificateTemplate', required: true },
  templateVersion: { type: Number, required: true, default: 1 },
  certificateNumber: { type: String, required: true, unique: true, index: true },
  verificationCode: { type: String, required: true, unique: true, index: true },
  issueDate: { type: Date, required: true, default: Date.now },
  completionDate: { type: Date, default: null },
  status: {
    type: String,
    enum: ['issued', 'revoked'],
    default: 'issued',
    index: true
  },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, refPath: 'issuedByModel', required: true },
  issuedByModel: { type: String, enum: ['Organisation', 'User'], required: true },
  replacementFor: { type: mongoose.Schema.Types.ObjectId, ref: 'Certificate', default: null },
  pdfFileId: { type: String, default: null },
  snapshot: {
    learnerName: { type: String, required: true },
    courseTitle: { type: String, required: true },
    organisationName: { type: String, required: true },
    instructorName: { type: String, default: '' },
    courseDuration: { type: String, default: '' },
    design: { type: mongoose.Schema.Types.Mixed, required: true }
  },
  revokedAt: { type: Date, default: null },
  revokedBy: { type: mongoose.Schema.Types.ObjectId, refPath: 'revokedByModel', default: null },
  revokedByModel: { type: String, enum: ['Organisation', 'User'], default: null },
  revocationReason: { type: String, trim: true, maxlength: 1000, default: '' }
}, { timestamps: true });

certificateSchema.index({ organisation: 1, course: 1, youth: 1 });
certificateSchema.index({ application: 1, status: 1 });
certificateSchema.index(
  { application: 1 },
  { unique: true, partialFilterExpression: { status: 'issued' } }
);

module.exports = mongoose.model('Certificate', certificateSchema);
