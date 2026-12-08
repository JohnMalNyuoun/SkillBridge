const mongoose = require('mongoose');

const certificateAuditSchema = new mongoose.Schema({
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  actorModel: { type: String, enum: ['Organisation', 'User'], required: true },
  action: {
    type: String,
    enum: ['template_created', 'template_updated', 'template_archived', 'certificate_issued', 'certificate_batch_issued', 'certificate_revoked'],
    required: true,
    index: true
  },
  certificateTemplate: { type: mongoose.Schema.Types.ObjectId, ref: 'CertificateTemplate', default: null },
  certificate: { type: mongoose.Schema.Types.ObjectId, ref: 'Certificate', default: null },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

module.exports = mongoose.model('CertificateAudit', certificateAuditSchema);
