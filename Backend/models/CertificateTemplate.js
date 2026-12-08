const mongoose = require('mongoose');

const certificateTemplateSchema = new mongoose.Schema({
  organisation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organisation',
    required: true,
    index: true
  },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  status: {
    type: String,
    enum: ['draft', 'active', 'archived'],
    default: 'draft',
    index: true
  },
  version: { type: Number, required: true, default: 1, min: 1 },
  design: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    default: {}
  },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation' }
}, { timestamps: true });

certificateTemplateSchema.index({ organisation: 1, name: 1 });

module.exports = mongoose.model('CertificateTemplate', certificateTemplateSchema);
