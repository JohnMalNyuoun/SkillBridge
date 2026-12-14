const express = require('express');
const router = express.Router();
const {
  createCourse,
  getOrgCourses,
  getOrgDiscoverCourses,
  getOrgCourse,
  updateCourse,
  getPublicationReadiness,
  publishCourse,
  closeCourse,
  archiveCourse,
  deleteCourse
} = require('../../controllers/organisation/courses');
const {
  getCurriculum,
  createSection,
  updateSection,
  deleteSection,
  createLesson,
  updateLesson,
  deleteLesson,
  reorderSections,
  reorderLessons,
  moveLessonToSection
} = require('../../controllers/organisation/curriculum');
const {
  createCourseGroupChat,
  getCourseGroupChat,
  searchGroupChatMembers,
  updateGroupChatModerators,
  updateGroupChatMembers,
  requireGroupChatAccess,
  uploadChatAttachment,
  downloadChatAttachment
} = require('../../controllers/organisation/groupChat');
const { startCourseCall } = require('../../controllers/courseCalls');
const {
  getAssessmentSubmissions,
  gradeAssessmentSubmission,
  recordPhysicalAssessment
} = require('../../controllers/organisation/assessments');
const {
  createCourseMediaUpload,
  completeCourseMediaUpload,
  deleteCourseMedia,
  getManagerCourseMediaDownload
} = require('../../controllers/courseMedia');
const { protect } = require('../../middleware/auth');
const { isOrganisation } = require('../../middleware/isOrganisation');
const { isOrgAdmin } = require('../../middleware/isOrgAdmin');
const { isOrgApplicantReviewer } = require('../../middleware/isOrgApplicantReviewer');
const { isCurriculumManager } = require('../../middleware/isCurriculumManager');
const {
  uploadCourseImage,
  uploadGroupChatAttachment,
  validateUploadedImage
} = require('../../middleware/upload');
const { error } = require('../../utils/apiResponse');
const {
  listSessions,
  createSession,
  updateSession,
  generateAttendanceCode,
  getAttendance,
  recordAttendanceManually,
  getOrganisationProgress
} = require('../../controllers/lifecycle');

const handleCourseImageUpload = (req, res, next) => {
  uploadCourseImage.single('coverImage')(req, res, (err) => {
    if (!err) return validateUploadedImage(req, res, next);

    if (err.code === 'LIMIT_FILE_SIZE') {
      return error(res, 400, 'Cover image is too large. Maximum size is 5MB.');
    }

    return error(res, 400, err.message || 'Invalid cover image upload');
  });
};

const handleGroupChatAttachmentUpload = (req, res, next) => {
  uploadGroupChatAttachment.single('file')(req, res, (err) => {
    if (!err) return next();

    if (err.code === 'LIMIT_FILE_SIZE') {
      return error(res, 400, 'Attachment is too large. Maximum size is 10MB.');
    }

    return error(res, 400, err.message || 'Invalid group chat attachment.');
  });
};

router.post('/', protect, isOrganisation, handleCourseImageUpload, createCourse);
router.get('/:courseId/sessions', protect, isOrgApplicantReviewer, listSessions);
router.post('/:courseId/sessions', protect, isCurriculumManager, createSession);
router.patch('/:courseId/sessions/:sessionId', protect, isCurriculumManager, updateSession);
router.post('/:courseId/sessions/:sessionId/attendance-code', protect, isCurriculumManager, generateAttendanceCode);
router.get('/:courseId/sessions/:sessionId/attendance', protect, isOrgApplicantReviewer, getAttendance);
router.put('/:courseId/sessions/:sessionId/attendance/:youthId', protect, isCurriculumManager, recordAttendanceManually);
router.get('/:courseId/progress', protect, isOrgApplicantReviewer, getOrganisationProgress);
router.get('/:courseId/curriculum', protect, isCurriculumManager, getCurriculum);
router.get('/:courseId/assessments/submissions', protect, isCurriculumManager, getAssessmentSubmissions);
router.patch(
  '/:courseId/assessments/submissions/:submissionId/grade',
  protect,
  isCurriculumManager,
  gradeAssessmentSubmission
);
router.post(
  '/:courseId/assessments/:lessonId/:blockId/learners/:youthId/physical-result',
  protect,
  isCurriculumManager,
  recordPhysicalAssessment
);
router.post('/:courseId/media/uploads', protect, isCurriculumManager, createCourseMediaUpload);
router.post('/:courseId/media/complete', protect, isCurriculumManager, completeCourseMediaUpload);
router.get('/:courseId/media/download', protect, isCurriculumManager, getManagerCourseMediaDownload);
router.delete('/:courseId/media', protect, isCurriculumManager, deleteCourseMedia);
router.post('/:courseId/curriculum/sections', protect, isCurriculumManager, createSection);
router.patch('/:courseId/curriculum/sections/order', protect, isCurriculumManager, reorderSections);
router.patch('/:courseId/curriculum/items/:lessonId/move', protect, isCurriculumManager, moveLessonToSection);
router.patch('/:courseId/curriculum/sections/:sectionId', protect, isCurriculumManager, updateSection);
router.delete('/:courseId/curriculum/sections/:sectionId', protect, isCurriculumManager, deleteSection);
router.post('/:courseId/curriculum/sections/:sectionId/lessons', protect, isCurriculumManager, createLesson);
router.patch(
  '/:courseId/curriculum/sections/:sectionId/lessons/order',
  protect,
  isCurriculumManager,
  reorderLessons
);
router.patch(
  '/:courseId/curriculum/sections/:sectionId/lessons/:lessonId',
  protect,
  isCurriculumManager,
  updateLesson
);
router.delete(
  '/:courseId/curriculum/sections/:sectionId/lessons/:lessonId',
  protect,
  isCurriculumManager,
  deleteLesson
);
router.post('/:courseId/group-chat', protect, isOrgAdmin, createCourseGroupChat);
router.post(
  '/:courseId/group-chat/attachments',
  protect,
  requireGroupChatAccess,
  handleGroupChatAttachmentUpload,
  uploadChatAttachment
);
router.get(
  '/:courseId/group-chat/attachments/:attachmentId',
  protect,
  requireGroupChatAccess,
  downloadChatAttachment
);
router.get('/:courseId/group-chat', protect, getCourseGroupChat);
router.get('/:courseId/group-chat/members/search', protect, searchGroupChatMembers);
router.patch('/:courseId/group-chat/moderators', protect, isOrgAdmin, updateGroupChatModerators);
router.patch('/:courseId/group-chat/members', protect, updateGroupChatMembers);
router.post('/:courseId/group-calls', protect, isOrgApplicantReviewer, startCourseCall);
router.get('/', protect, isOrgApplicantReviewer, getOrgCourses);
router.get('/discover', protect, isOrganisation, getOrgDiscoverCourses);
router.get('/:id/publication-readiness', protect, isOrganisation, getPublicationReadiness);
router.get('/:id', protect, isOrgApplicantReviewer, getOrgCourse);
router.put('/:id', protect, isOrganisation, handleCourseImageUpload, updateCourse);
router.put('/:id/publish', protect, isOrganisation, publishCourse);
router.put('/:id/close', protect, isOrganisation, closeCourse);
router.put('/:id/archive', protect, isOrganisation, archiveCourse);
router.delete('/:id', protect, isOrganisation, deleteCourse);

module.exports = router;
