const express = require('express');
const router = express.Router();
const { verifyCertificate } = require('../controllers/certificates');

router.get('/verify/:code', verifyCertificate);

module.exports = router;
