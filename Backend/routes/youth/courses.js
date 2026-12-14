const express = require('express');
const router = express.Router();
const {
	getAllCourses,
	getCourse,
	getCourseClassroom,
	getCourseEngagement,
	toggleCourseReaction,
	addCourseComment
} = require('../../controllers/youth/courses');
const { protect } = require('../../middleware/auth');
const { isYouth } = require('../../middleware/isYouth');
const {
  getLearnerCourseMediaDownload
} = require('../../controllers/courseMedia');
const {
  submitAssessment,
  getLearnerAssessments,
  getLearnerGradebook
} = require('../../controllers/youth/assessments');
const {
  getLearnerSessions,
  checkInAttendance,
  completeLesson,
  updateCurrentLesson
} = require('../../controllers/lifecycle');

router.get('/', protect, isYouth, getAllCourses);
router.get('/gradebook', protect, isYouth, getLearnerGradebook);
router.get('/:id/engagement', protect, isYouth, getCourseEngagement);
router.get('/:courseId/classroom', protect, isYouth, getCourseClassroom);
router.get('/:courseId/media/download', protect, isYouth, getLearnerCourseMediaDownload);
router.get('/:courseId/sessions', protect, isYouth, getLearnerSessions);
router.post('/:courseId/sessions/:sessionId/check-in', protect, isYouth, checkInAttendance);
router.put('/:courseId/progress/current-lesson/:lessonId', protect, isYouth, updateCurrentLesson);
router.put('/:courseId/progress/lessons/:lessonId', protect, isYouth, completeLesson);
router.get('/:courseId/assessments', protect, isYouth, getLearnerAssessments);
router.post('/:courseId/assessments/:lessonId/:blockId/submissions', protect, isYouth, submitAssessment);
router.put('/:id/reaction', protect, isYouth, toggleCourseReaction);
router.post('/:id/comments', protect, isYouth, addCourseComment);
router.get('/:id', protect, isYouth, getCourse);

module.exports = router;