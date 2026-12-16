const express = require('express');
const { protect } = require('../../middleware/auth');
const { isYouth } = require('../../middleware/isYouth');
const { getLearnerDashboardSummary } = require('../../controllers/youth/dashboard');

const router = express.Router();

router.get('/summary', protect, isYouth, getLearnerDashboardSummary);

module.exports = router;
