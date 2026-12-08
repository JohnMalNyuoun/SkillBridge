const crypto = require('crypto');
const mongoose = require('mongoose');
const CertificateTemplate = require('../models/CertificateTemplate');
const Certificate = require('../models/Certificate');
const CertificateAudit = require('../models/CertificateAudit');
const Course = require('../models/course');
const Application = require('../models/Application');
const User = require('../models/Users');
const Organisation = require('../models/Organisation');
const { success, error } = require('../utils/apiResponse');
const { notify } = require('../services/notificationService');
const { buildPdfBuffer, storePdf, openPdf } = require('../services/certificatePdfService');
const { uploadImage } = require('../services/mongodbImageService');

const isValidId = (value) => mongoose.isObjectIdOrHexString(value);

const ALLOWED_PLACEHOLDERS = new Set([
  'learner_name',
  'course_title',
  'organisation_name',
  'completion_date',
  'issue_date',
  'certificate_number',
  'instructor_name',
  'course_duration'
]);

const validatePlaceholders = (design) => {
  const textValues = [
    design.heading,
    design.subtitle,
    design.introductorySentence,
    design.achievementStatement,
    design.closingStatement,
    design.organisationNameLabel,
    design.signatureLabelOne,
    design.signatureLabelTwo,
    design.footerText
  ];
  for (const text of textValues) {
    const placeholders = String(text || '').match(/\{[^{}]+\}/g) || [];
    for (const placeholder of placeholders) {
      const key = placeholder.slice(1, -1);
      if (!ALLOWED_PLACEHOLDERS.has(key)) return key;
    }
  }
  return null;
};

const defaultDesign = () => ({
  orientation: 'landscape',
  pageSize: 'A4',
  margin: 36,
  backgroundColor: '#FFFFFF',
  primaryColor: '#173B67',
  secondaryColor: '#246BCE',
  accentColor: '#D5A94F',
  headingColor: '#173B67',
  bodyColor: '#172B4D',
  recipientNameColor: '#173B67',
  organisationNameColor: '#173B67',
  borderColor: '#D5A94F',
  borderThickness: 3,
  borderStyle: 'solid',
  cornerDecoration: 'lines',
  headerLayout: 'logo-row',
  footerLayout: 'certificate-number',
  organisationLogoUrl: null,
  organisationLogoAlign: 'left',
  organisationLogoSize: 52,
  skillBridgeLogoAlign: 'right',
  skillBridgeLogoSize: 44,
  heading: 'Certificate of Completion',
  subtitle: 'This certificate is proudly presented to',
  introductorySentence: 'This is to certify that',
  achievementStatement: 'For successfully completing {course_title}.',
  organisationNameLabel: '{organisation_name}',
  closingStatement: 'Awarded with appreciation.',
  signatureLabelOne: 'Authorised Signatory',
  signatureLabelTwo: 'Organisation Representative',
  footerText: 'Verify this certificate using the QR code.',
  headingFontSize: 28,
  bodyFontSize: 13,
  recipientNameFontSize: 24,
  fontFamily: 'Helvetica',
  headingFontFamily: 'Helvetica-Bold',
  bodyFontFamily: 'Helvetica',
  recipientNameFontFamily: 'Helvetica-Bold',
  textAlign: 'center'
});

const sanitizeDesign = (input) => {
  const defaults = defaultDesign();
  const design = { ...defaults, ...(input && typeof input === 'object' ? input : {}) };
  design.orientation = ['portrait', 'landscape'].includes(design.orientation) ? design.orientation : 'landscape';
  design.pageSize = 'A4';
  design.borderStyle = ['solid', 'double', 'none'].includes(design.borderStyle) ? design.borderStyle : 'solid';
  design.cornerDecoration = ['none', 'lines', 'minimal'].includes(design.cornerDecoration) ? design.cornerDecoration : 'lines';
  for (const field of ['organisationLogoAlign', 'skillBridgeLogoAlign']) {
    design[field] = ['left', 'center', 'right'].includes(design[field]) ? design[field] : 'left';
  }
  design.organisationLogoSize = Math.min(72, Math.max(32, Number(design.organismLogoSize) || Number(design.organisationLogoSize) || 52));
  design.skillBridgeLogoSize = Math.min(68, Math.max(28, Number(design.skillBridgeLogoSize) || 44));
  design.margin = Math.min(54, Math.max(24, Number(design.margin) || 36));
  design.borderThickness = Math.min(12, Math.max(1, Number(design.borderThickness) || 3));
  design.headingFontSize = Math.min(44, Math.max(16, Number(design.headingFontSize) || 28));
  design.bodyFontSize = Math.min(22, Math.max(9, Number(design.bodyFontSize) || 13));
  design.recipientNameFontSize = Math.min(36, Math.max(14, Number(design.recipientNameFontSize) || 24));
  const allowedFonts = new Set(['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Times-Roman', 'Times-Bold', 'Courier']);
  for (const field of ['fontFamily', 'headingFontFamily', 'bodyFontFamily', 'recipientNameFontFamily']) {
    if (!allowedFonts.has(design[field])) design[field] = field === 'headingFontFamily' || field === 'recipientNameFontFamily'
      ? 'Helvetica-Bold'
      : 'Helvetica';
  }
  return design;
};

const generateCertificateNumber = () => {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(5).toString('hex').toUpperCase().slice(0, 10);
  return `SB-${year}-${suffix}`;
};

const generateVerificationCode = () => crypto.randomBytes(32).toString('base64url');

const organisationForRequest = async (req) => Organisation.findById(req.organizationId || req.user.id);

const audit = async ({ req, organisation, action, template, certificate, metadata }) => {
  await CertificateAudit.create({
    organisation: organisation._id,
    actor: req.user.id,
    actorModel: req.user.role === 'organisation' ? 'Organisation' : 'User',
    action,
    certificateTemplate: template?._id || null,
    certificate: certificate?._id || null,
    metadata: metadata || {}
  });
};

const listTemplates = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const templates = await CertificateTemplate.find({ organisation: organisation._id })
      .sort({ updatedAt: -1 })
      .lean();
    return success(res, 200, 'Certificate templates fetched', templates);
  } catch (err) {
    return error(res, 500, 'Unable to load certificate templates');
  }
};

const createTemplate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const name = String(req.body?.name || '').trim();
    if (!name) return error(res, 400, 'Template name is required');
    const design = sanitizeDesign(req.body?.design);
    const invalidPlaceholder = validatePlaceholders(design);
    if (invalidPlaceholder) return error(res, 400, `Unsupported placeholder: {${invalidPlaceholder}}`);
    const template = await CertificateTemplate.create({
      organisation: organisation._id,
      name,
      status: req.body?.status === 'active' ? 'active' : 'draft',
      version: 1,
      design,
      createdBy: organisation._id,
      updatedBy: organisation._id
    });
    await audit({ req, organisation, action: 'template_created', template, metadata: { name } });
    return success(res, 201, 'Certificate template created', template);
  } catch (err) {
    return error(res, 500, 'Unable to create certificate template');
  }
};

const updateTemplate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid template ID');
    const template = await CertificateTemplate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!template) return error(res, 404, 'Certificate template not found');
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return error(res, 400, 'Template name is required');
      template.name = name;
    }
    if (req.body?.design !== undefined) {
      const design = sanitizeDesign(req.body.design);
      const invalidPlaceholder = validatePlaceholders(design);
      if (invalidPlaceholder) return error(res, 400, `Unsupported placeholder: {${invalidPlaceholder}}`);
      template.design = design;
      template.version += 1;
    }
    if (req.body?.status !== undefined && ['draft', 'active', 'archived'].includes(req.body.status)) {
      template.status = req.body.status;
    }
    template.updatedBy = organisation._id;
    await template.save();
    await audit({ req, organisation, action: 'template_updated', template, metadata: { version: template.version } });
    return success(res, 200, 'Certificate template updated', template);
  } catch (err) {
    return error(res, 500, 'Unable to update certificate template');
  }
};

const uploadTemplateImage = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid template ID');
    const template = await CertificateTemplate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!template) return error(res, 404, 'Certificate template not found');
    const imageUrl = await uploadImage(req.file);
    if (!imageUrl) return error(res, 400, 'An image is required');
    const imageFields = {
      background: 'backgroundImageUrl',
      organisation: 'organisationLogoUrl',
      signatureOne: 'signatureImageOneUrl',
      signatureTwo: 'signatureImageTwoUrl'
    };
    const imageField = imageFields[req.params.kind];
    if (!imageField) return error(res, 400, 'Invalid certificate image type');
    template.design = sanitizeDesign({
      ...template.design,
      [imageField]: imageUrl
    });
    template.version += 1;
    await template.save();
    await audit({ req, organisation, action: 'template_updated', template, metadata: { imageType: req.params.kind } });
    return success(res, 200, 'Template image updated', { imageUrl, template });
  } catch (err) {
    return error(res, 500, 'Unable to upload template image');
  }
};

const duplicateTemplate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid template ID');
    const source = await CertificateTemplate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!source) return error(res, 404, 'Certificate template not found');
    const template = await CertificateTemplate.create({
      organisation: organisation._id,
      name: `${source.name} Copy`,
      status: 'draft',
      version: 1,
      design: source.design,
      createdBy: organisation._id,
      updatedBy: organisation._id
    });
    await audit({ req, organisation, action: 'template_created', template, metadata: { duplicatedFrom: source._id } });
    return success(res, 201, 'Certificate template duplicated', template);
  } catch (err) {
    return error(res, 500, 'Unable to duplicate certificate template');
  }
};

const archiveTemplate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid template ID');
    const template = await CertificateTemplate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!template) return error(res, 404, 'Certificate template not found');
    template.status = 'archived';
    await template.save();
    await audit({ req, organisation, action: 'template_archived', template });
    return success(res, 200, 'Certificate template archived', template);
  } catch (err) {
    return error(res, 500, 'Unable to archive certificate template');
  }
};

const getEligibility = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const { courseId } = req.params;
    if (!isValidId(courseId)) return error(res, 400, 'Invalid course ID');
    const course = await Course.findOne({ _id: courseId, organisation: organisation._id });
    if (!course) return error(res, 404, 'Course not found');

    const applications = await Application.find({
      course: course._id,
      organisation: organisation._id,
      status: 'accepted'
    }).populate('youth', 'fullName email photo');

    const eligibility = [];
    for (const application of applications) {
      const issued = await Certificate.findOne({
        application: application._id,
        status: 'issued'
      }).select('_id certificateNumber issueDate');
      const reasons = [];
      if (application.completionStatus !== 'completed') reasons.push('Organisation completion status is not completed');
      if (!application.youth) reasons.push('Learner record is unavailable');
      if (issued) reasons.push('Certificate already issued');
      eligibility.push({
        applicationId: application._id,
        youth: application.youth ? {
          _id: application.youth._id,
          fullName: application.youth.fullName,
          photo: application.youth.photo
        } : null,
        completionStatus: application.completionStatus || null,
        eligible: reasons.length === 0,
        reasons,
        existingCertificate: issued
      });
    }
    return success(res, 200, 'Certificate eligibility fetched', { course, learners: eligibility });
  } catch (err) {
    return error(res, 500, 'Unable to check certificate eligibility');
  }
};

const issueOne = async ({ req, organisation, course, application, template, replacementFor }) => {
  if (application.status !== 'accepted') throw Object.assign(new Error('Accepted application required'), { statusCode: 400 });
  if (application.completionStatus !== 'completed') throw Object.assign(new Error('Learner has not been marked completed'), { statusCode: 400 });
  if (String(application.organisation) !== String(organisation._id) || String(application.course) !== String(course._id)) {
    throw Object.assign(new Error('Certificate eligibility record mismatch'), { statusCode: 403 });
  }
  if (!replacementFor) {
    const existing = await Certificate.findOne({ application: application._id, status: 'issued' });
    if (existing) throw Object.assign(new Error('Certificate already issued'), { statusCode: 409 });
  }

  const youth = await User.findById(application.youth).select('fullName');
  if (!youth) throw Object.assign(new Error('Learner record unavailable'), { statusCode: 404 });

  let instructorName = '';
  if (course.assignedInstructor) {
    const instructor = await User.findById(course.assignedInstructor).select('fullName');
    instructorName = instructor?.fullName || '';
  }
  const courseDuration = course.startDate && course.endDate
    ? `${Math.max(1, Math.ceil((new Date(course.endDate) - new Date(course.startDate)) / 86400000))} days`
    : '';

  let certificateNumber;
  let certificate;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    certificateNumber = generateCertificateNumber();
    try {
      certificate = new Certificate({
        youth: youth._id,
        course: course._id,
        organisation: organisation._id,
        application: application._id,
        template: template._id,
        templateVersion: template.version,
        certificateNumber,
        verificationCode: generateVerificationCode(),
        issueDate: new Date(),
        completionDate: application.completionMarkedAt || null,
        status: 'issued',
        issuedBy: req.user.id,
        issuedByModel: req.user.role === 'organisation' ? 'Organisation' : 'User',
        replacementFor: replacementFor?._id || null,
        snapshot: {
          learnerName: youth.fullName,
          courseTitle: course.title,
          organisationName: organisation.name,
          instructorName,
          courseDuration,
          design: { ...template.design }
        }
      });
      await certificate.validate();
      break;
    } catch (err) {
      if (err.code !== 11000) throw err;
      certificate = null;
    }
  }
  if (!certificate) throw Object.assign(new Error('Could not generate a unique certificate number'), { statusCode: 409 });

  const pdfBuffer = await buildPdfBuffer({
    certificate: certificate.toObject(),
    organisation,
    learner: youth,
    course,
    design: certificate.snapshot.design
  });
  certificate.pdfFileId = await storePdf(pdfBuffer, certificate.certificateNumber);
  await certificate.save();

  await audit({
    req,
    organisation,
    action: 'certificate_issued',
    template,
    certificate,
    metadata: { courseId: course._id, youthId: youth._id, replacement: Boolean(replacementFor) }
  });
  await notify({
    recipient: youth._id,
    recipientModel: 'User',
    title: 'Certificate Issued',
    message: `Your certificate for ${course.title} has been issued.`,
    type: 'certificate_issued',
    reference: certificate._id,
    referenceModel: 'Certificate',
    sender: organisation._id,
    senderModel: 'Organisation'
  });
  return certificate;
};

const issueCertificate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const { courseId, applicationId, templateId, replacementCertificateId } = req.body || {};
    if (!isValidId(courseId) || !isValidId(applicationId) || !isValidId(templateId)) {
      return error(res, 400, 'Valid course, application, and template IDs are required');
    }
    const course = await Course.findOne({ _id: courseId, organisation: organisation._id }).populate('assignedInstructor', 'fullName');
    if (!course) return error(res, 404, 'Course not found');
    const application = await Application.findOne({ _id: applicationId, course: courseId, organisation: organisation._id });
    if (!application) return error(res, 404, 'Application not found');
    const template = await CertificateTemplate.findOne({ _id: templateId, organisation: organisation._id, status: 'active' });
    if (!template) return error(res, 400, 'Select an active certificate template');

    let replacementFor = null;
    if (replacementCertificateId) {
      if (!isValidId(replacementCertificateId)) return error(res, 400, 'Invalid replacement certificate ID');
      replacementFor = await Certificate.findOne({
        _id: replacementCertificateId,
        organisation: organisation._id,
        youth: application.youth,
        course: course._id
      });
      if (!replacementFor) return error(res, 404, 'Replacement certificate not found');
      if (replacementFor.status === 'issued') {
        replacementFor.status = 'revoked';
        replacementFor.revokedAt = new Date();
        replacementFor.revokedBy = req.user.id;
        replacementFor.revokedByModel = req.user.role === 'organisation' ? 'Organisation' : 'User';
        replacementFor.revocationReason = 'Replaced by a newly issued certificate';
        await replacementFor.save();
      }
    }

    const certificate = await issueOne({
      req,
      organisation,
      course,
      application,
      template,
      replacementFor
    });
    return success(res, 201, 'Certificate issued', certificate);
  } catch (err) {
    if (err.statusCode) return error(res, err.statusCode, err.message);
    return error(res, 500, 'Unable to issue certificate');
  }
};

const batchIssueCertificates = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const { courseId, templateId, applicationIds } = req.body || {};
    if (!isValidId(courseId) || !isValidId(templateId) || !Array.isArray(applicationIds)) {
      return error(res, 400, 'Valid course, template, and application selections are required');
    }
    const course = await Course.findOne({ _id: courseId, organisation: organisation._id }).populate('assignedInstructor', 'fullName');
    if (!course) return error(res, 404, 'Course not found');
    const template = await CertificateTemplate.findOne({ _id: templateId, organisation: organisation._id, status: 'active' });
    if (!template) return error(res, 400, 'Select an active certificate template');

    const successes = [];
    const failures = [];
    for (const applicationId of applicationIds) {
      if (!isValidId(applicationId)) {
        failures.push({ applicationId, message: 'Invalid application ID' });
        continue;
      }
      const application = await Application.findOne({ _id: applicationId, course: courseId, organisation: organisation._id });
      if (!application) {
        failures.push({ applicationId, message: 'Application not found' });
        continue;
      }
      try {
        const certificate = await issueOne({ req, organisation, course, application, template, replacementFor: null });
        successes.push({ applicationId, certificateId: certificate._id, certificateNumber: certificate.certificateNumber });
      } catch (err) {
        failures.push({ applicationId, message: err.message || 'Unable to issue certificate' });
      }
    }
    await CertificateAudit.create({
      organisation: organisation._id,
      actor: req.user.id,
      actorModel: req.user.role === 'organisation' ? 'Organisation' : 'User',
      action: 'certificate_batch_issued',
      certificateTemplate: template._id,
      metadata: { courseId, successCount: successes.length, failureCount: failures.length }
    });
    return success(res, 200, 'Batch certificate issuance completed', { successes, failures });
  } catch (err) {
    return error(res, 500, 'Unable to complete batch certificate issuance');
  }
};

const listOrganisationCertificates = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    const filter = { organisation: organisation._id };
    if (req.query.status && ['issued', 'revoked'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.courseId && isValidId(req.query.courseId)) filter.course = req.query.courseId;
    const certificates = await Certificate.find(filter)
      .populate('youth', 'fullName email')
      .populate('course', 'title')
      .sort({ issueDate: -1 })
      .lean();
    const [issued, revoked] = await Promise.all([
      Certificate.countDocuments({ organisation: organisation._id, status: 'issued' }),
      Certificate.countDocuments({ organisation: organisation._id, status: 'revoked' })
    ]);
    return success(res, 200, 'Organisation certificates fetched', {
      certificates,
      metrics: { issued, revoked, total: issued + revoked }
    });
  } catch (err) {
    return error(res, 500, 'Unable to load organisation certificates');
  }
};

const revokeCertificate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid certificate ID');
    const reason = String(req.body?.reason || '').trim();
    if (!reason) return error(res, 400, 'A revocation reason is required');
    const certificate = await Certificate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!certificate) return error(res, 404, 'Certificate not found');
    if (certificate.status === 'revoked') return error(res, 400, 'Certificate is already revoked');
    certificate.status = 'revoked';
    certificate.revokedAt = new Date();
    certificate.revokedBy = req.user.id;
    certificate.revokedByModel = req.user.role === 'organisation' ? 'Organisation' : 'User';
    certificate.revocationReason = reason;
    await certificate.save();
    await audit({
      req,
      organisation,
      action: 'certificate_revoked',
      certificate,
      metadata: { reason }
    });
    return success(res, 200, 'Certificate revoked', certificate);
  } catch (err) {
    return error(res, 500, 'Unable to revoke certificate');
  }
};

const listYouthCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({ youth: req.user.id })
      .populate('course', 'title')
      .populate('organisation', 'name logo')
      .sort({ issueDate: -1 })
      .lean();
    return success(res, 200, 'Learner certificates fetched', certificates);
  } catch (err) {
    return error(res, 500, 'Unable to load learner certificates');
  }
};

const streamCertificatePdf = async (req, res, certificate) => {
  if (!certificate.pdfFileId) return error(res, 404, 'Certificate PDF is unavailable');
  const pdf = await openPdf(certificate.pdfFileId);
  if (!pdf) return error(res, 404, 'Certificate PDF is unavailable');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${certificate.certificateNumber}.pdf"`);
  pdf.stream.pipe(res);
};

const downloadOrganisationCertificate = async (req, res) => {
  try {
    const organisation = await organisationForRequest(req);
    if (!organisation) return error(res, 403, 'Organisation not found');
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid certificate ID');
    const certificate = await Certificate.findOne({ _id: req.params.id, organisation: organisation._id });
    if (!certificate) return error(res, 404, 'Certificate not found');
    return streamCertificatePdf(req, res, certificate);
  } catch (err) {
    return error(res, 500, 'Unable to download certificate');
  }
};

const downloadYouthCertificate = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return error(res, 400, 'Invalid certificate ID');
    const certificate = await Certificate.findOne({ _id: req.params.id, youth: req.user.id });
    if (!certificate) return error(res, 404, 'Certificate not found');
    return streamCertificatePdf(req, res, certificate);
  } catch (err) {
    return error(res, 500, 'Unable to download certificate');
  }
};

const verifyCertificate = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!code || code.length < 32 || code.length > 128) return error(res, 400, 'Invalid verification code');
    const certificate = await Certificate.findOne({ verificationCode: code })
      .populate('youth', 'fullName')
      .populate('course', 'title')
      .populate('organisation', 'name')
      .lean();
    if (!certificate) return error(res, 404, 'Certificate not found');
    return success(res, 200, 'Certificate verification result', {
      valid: certificate.status === 'issued',
      status: certificate.status,
      certificateNumber: certificate.certificateNumber,
      learnerName: certificate.youth?.fullName || certificate.snapshot?.learnerName || '',
      courseTitle: certificate.course?.title || certificate.snapshot?.courseTitle || '',
      organisationName: certificate.organisation?.name || certificate.snapshot?.organisationName || '',
      issueDate: certificate.issueDate,
      completionDate: certificate.completionDate,
      revokedAt: certificate.status === 'revoked' ? certificate.revokedAt : null,
      revocationReason: certificate.status === 'revoked' ? certificate.revocationReason : null
    });
  } catch (err) {
    return error(res, 500, 'Unable to verify certificate');
  }
};

module.exports = {
  defaultDesign,
  listTemplates,
  createTemplate,
  updateTemplate,
  uploadTemplateImage,
  duplicateTemplate,
  archiveTemplate,
  getEligibility,
  issueCertificate,
  batchIssueCertificates,
  listOrganisationCertificates,
  revokeCertificate,
  listYouthCertificates,
  downloadOrganisationCertificate,
  downloadYouthCertificate,
  verifyCertificate
};
