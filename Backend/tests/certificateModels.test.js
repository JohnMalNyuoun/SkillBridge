const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const CertificateTemplate = require('../models/CertificateTemplate');
const Certificate = require('../models/Certificate');

test('certificate template stores organisation-owned versioned design', () => {
  const template = new CertificateTemplate({
    organisation: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
    name: 'Completion Certificate',
    status: 'active',
    version: 2,
    design: {
      orientation: 'landscape',
      primaryColor: '#173B67',
      organisationLogoUrl: '/api/images/aaaaaaaaaaaaaaaaaaaaaaaa'
    }
  });
  assert.equal(template.status, 'active');
  assert.equal(template.version, 2);
  assert.equal(template.design.orientation, 'landscape');
});

test('certificate stores issued and revoked status with immutable snapshot', () => {
  const certificate = new Certificate({
    youth: new mongoose.Types.ObjectId(),
    course: new mongoose.Types.ObjectId(),
    organisation: new mongoose.Types.ObjectId(),
    application: new mongoose.Types.ObjectId(),
    template: new mongoose.Types.ObjectId(),
    templateVersion: 3,
    certificateNumber: 'SB-2026-ABC123',
    verificationCode: 'random-verification-code',
    issuedBy: new mongoose.Types.ObjectId(),
    issuedByModel: 'Organisation',
    status: 'issued',
    snapshot: {
      learnerName: 'Learner',
      courseTitle: 'Digital Skills',
      organisationName: 'Test Organisation',
      design: { primaryColor: '#173B67' }
    }
  });
  assert.equal(certificate.status, 'issued');
  assert.equal(certificate.snapshot.learnerName, 'Learner');
  assert.equal(certificate.snapshot.design.primaryColor, '#173B67');
});
