const express = require('express');
const router = express.Router();
const {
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
  downloadOrganisationCertificate
} = require('../../controllers/certificates');
const { protect } = require('../../middleware/auth');
const { isOrgAdmin } = require('../../middleware/isOrgAdmin');
const { uploadLogo, validateUploadedImage } = require('../../middleware/upload');

router.use(protect, isOrgAdmin);

router.get('/templates', listTemplates);
router.post('/templates', createTemplate);
router.put('/templates/:id', updateTemplate);
router.post('/templates/:id/duplicate', duplicateTemplate);
router.put('/templates/:id/archive', archiveTemplate);
router.post('/templates/:id/image/:kind', uploadLogo.single('image'), validateUploadedImage, uploadTemplateImage);
router.get('/courses/:courseId/eligibility', getEligibility);
router.get('/', listOrganisationCertificates);
router.post('/issue', issueCertificate);
router.post('/batch-issue', batchIssueCertificates);
router.put('/:id/revoke', revokeCertificate);
router.get('/:id/download', downloadOrganisationCertificate);

module.exports = router;
