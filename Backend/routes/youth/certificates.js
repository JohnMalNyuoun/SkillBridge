const express = require('express');
const router = express.Router();
const { protect } = require('../../middleware/auth');
const { isYouth } = require('../../middleware/isYouth');
const {
  listYouthCertificates,
  downloadYouthCertificate
} = require('../../controllers/certificates');

router.use(protect, isYouth);
router.get('/', listYouthCertificates);
router.get('/:id/download', downloadYouthCertificate);

module.exports = router;
