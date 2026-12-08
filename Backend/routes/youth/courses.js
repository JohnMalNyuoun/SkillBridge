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
  getLearnerSessions,
  checkInAttendance,
  completeLesson
} = require('../../controllers/lifecycle');

router.get('/', protect, isYouth, getAllCourses);
router.get('/:id/engagement', protect, isYouth, getCourseEngagement);
router.get('/:courseId/classroom', protect, isYouth, getCourseClassroom);
router.get('/:courseId/sessions', protect, isYouth, getLearnerSessions);
router.post('/:courseId/sessions/:sessionId/check-in', protect, isYouth, checkInAttendance);
router.put('/:courseId/progress/lessons/:lessonId', protect, isYouth, completeLesson);
router.put('/:id/reaction', protect, isYouth, toggleCourseReaction);
router.post('/:id/comments', protect, isYouth, addCourseComment);
router.get('/:id', protect, isYouth, getCourse);

module.exports = router;