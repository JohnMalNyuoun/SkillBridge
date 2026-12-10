const express = require('express');
const {
  getOrgDashboard,
  createOrgMember,
  updateOrgMember
} = require('../../controllers/organisation/dashboard');
const {
  getOrgDashboardOverview,
  downloadOrgDashboardReport
} = require('../../controllers/organisation/dashboardReports');
const { protect } = require('../../middleware/auth');
const { isOrgAdmin } = require('../../middleware/isOrgAdmin');
const { isOrgApplicantReviewer } = require('../../middleware/isOrgApplicantReviewer');

const router = express.Router();

router.get('/dashboard', protect, isOrgAdmin, getOrgDashboard);
router.get('/dashboard/overview', protect, isOrgApplicantReviewer, getOrgDashboardOverview);
router.get('/dashboard/report', protect, isOrgAdmin, downloadOrgDashboardReport);
router.post('/create-member', protect, isOrgAdmin, createOrgMember);
router.patch('/member/:id', protect, isOrgAdmin, updateOrgMember);

module.exports = router;
