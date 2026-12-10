const crypto = require('crypto');
const mongoose = require('mongoose');
const Course = require('../models/course');
const Application = require('../models/Application');
const User = require('../models/Users');
const CourseSession = require('../models/CourseSession');
const Attendance = require('../models/Attendance');
const { success, error } = require('../utils/apiResponse');
const { notify } = require('../services/notificationService');

const isValidId = (value) => mongoose.isObjectIdOrHexString(value);
const hashCode = (code) => crypto.createHash('sha256').update(code).digest('hex');

const loadCourseForActor = async (req, courseId) => {
  const course = await Course.findById(courseId);
  if (!course) return null;
  const organisationId = req.organizationId || req.user.id;
  if (String(course.organisation) !== String(organisationId)) return null;
  if (req.user.role === 'staff' && String(course.assignedInstructor || '') !== String(req.user.id)) return null;
  if (req.user.role === 'trainee') return null;
  return course;
};

const listSessions = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidId(courseId)) return error(res, 400, 'Invalid course ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const sessions = await CourseSession.find({ course: course._id, organisation: course.organisation })
      .populate('instructor', 'fullName email')
      .sort({ startAt: 1 })
      .lean();
    return success(res, 200, 'Course sessions fetched', sessions);
  } catch (err) {
    return error(res, 500, 'Unable to load course sessions');
  }
};

const createSession = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidId(courseId)) return error(res, 400, 'Invalid course ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const { title, description, deliveryType, startAt, endAt, venue, instructor, materials } = req.body || {};
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (!title?.trim()) return error(res, 400, 'Session title is required');
    if (!['physical', 'online', 'hybrid'].includes(deliveryType)) return error(res, 400, 'Invalid delivery type');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      return error(res, 400, 'Session start and end times are invalid');
    }
    if (deliveryType !== 'online' && !venue?.trim()) return error(res, 400, 'Venue is required for physical or hybrid sessions');
    if (instructor && !isValidId(instructor)) return error(res, 400, 'Invalid instructor ID');
    if (instructor) {
      const instructorUser = await User.findOne({
        _id: instructor,
        createdByOrg: course.organisation,
        role: { $in: ['staff', 'org_admin'] },
        isSuspended: { $ne: true }
      });
      if (!instructorUser) return error(res, 400, 'Instructor must be an active member of this organisation');
    }

    const session = await CourseSession.create({
      course: course._id,
      organisation: course.organisation,
      instructor: instructor || course.assignedInstructor || null,
      title: title.trim(),
      description: description?.trim() || '',
      deliveryType,
      startAt: start,
      endAt: end,
      venue: venue?.trim() || '',
      materials: Array.isArray(materials) ? materials : []
    });

    const acceptedApplications = await Application.find({ course: course._id, status: 'accepted' }).select('youth');
    await Promise.all(acceptedApplications.map((application) => notify({
      recipient: application.youth,
      recipientModel: 'User',
      title: 'New Course Session',
      message: `${course.title}: ${session.title} is scheduled for ${start.toLocaleString()}.`,
      type: 'course_session',
      reference: session._id,
      referenceModel: 'CourseSession',
      sender: req.user.id,
      senderModel: req.user.role === 'organisation' ? 'Organisation' : 'User'
    })));

    return success(res, 201, 'Course session created', session);
  } catch (err) {
    return error(res, 500, 'Unable to create course session');
  }
};

const updateSession = async (req, res) => {
  try {
    const { courseId, sessionId } = req.params;
    if (!isValidId(courseId) || !isValidId(sessionId)) return error(res, 400, 'Invalid course or session ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const session = await CourseSession.findOne({ _id: sessionId, course: course._id, organisation: course.organisation });
    if (!session) return error(res, 404, 'Session not found');
    const allowed = ['title', 'description', 'deliveryType', 'startAt', 'endAt', 'venue', 'status', 'materials', 'instructor'];
    for (const field of allowed) {
      if (req.body?.[field] !== undefined) session[field] = req.body[field];
    }
    if (session.startAt >= session.endAt) return error(res, 400, 'Session start and end times are invalid');
    await session.save();
    return success(res, 200, 'Course session updated', session);
  } catch (err) {
    return error(res, 500, 'Unable to update course session');
  }
};

const generateAttendanceCode = async (req, res) => {
  try {
    const { courseId, sessionId } = req.params;
    if (!isValidId(courseId) || !isValidId(sessionId)) return error(res, 400, 'Invalid course or session ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const session = await CourseSession.findOne({ _id: sessionId, course: course._id, organisation: course.organisation }).select('+attendanceCodeHash');
    if (!session) return error(res, 404, 'Session not found');
    if (session.status === 'cancelled') return error(res, 400, 'Cannot generate attendance for a cancelled session');
    const code = String(crypto.randomInt(100000, 1000000));
    session.attendanceCodeHash = hashCode(code);
    session.attendanceCodeExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    session.attendanceCodeGeneratedAt = new Date();
    await session.save();
    return success(res, 200, 'Attendance code generated', {
      code,
      expiresAt: session.attendanceCodeExpiresAt,
      sessionId: session._id
    });
  } catch (err) {
    return error(res, 500, 'Unable to generate attendance code');
  }
};

const getLearnerSessions = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidId(courseId)) return error(res, 400, 'Invalid course ID');
    const application = await Application.findOne({ youth: req.user.id, course: courseId, status: 'accepted' });
    if (!application) return error(res, 403, 'Accepted course application required');
    const sessions = await CourseSession.find({ course: courseId })
      .populate('instructor', 'fullName')
      .sort({ startAt: 1 })
      .lean();
    const attendance = await Attendance.find({ course: courseId, youth: req.user.id }).lean();
    const attendanceBySession = new Map(attendance.map((record) => [String(record.session), record]));
    return success(res, 200, 'Learner course sessions fetched', sessions.map((session) => ({
      ...session,
      attendanceCodeHash: undefined,
      attendanceCodeExpiresAt: undefined,
      attendance: attendanceBySession.get(String(session._id)) || null
    })));
  } catch (err) {
    return error(res, 500, 'Unable to load learner sessions');
  }
};

const checkInAttendance = async (req, res) => {
  try {
    const { courseId, sessionId } = req.params;
    const code = String(req.body?.code || '').trim();
    if (!isValidId(courseId) || !isValidId(sessionId)) return error(res, 400, 'Invalid course or session ID');
    if (!/^\d{6}$/.test(code)) return error(res, 400, 'Enter the six-digit attendance code');
    const application = await Application.findOne({ youth: req.user.id, course: courseId, status: 'accepted' });
    if (!application) return error(res, 403, 'Accepted course application required');
    const session = await CourseSession.findOne({ _id: sessionId, course: courseId }).select('+attendanceCodeHash');
    if (!session) return error(res, 404, 'Session not found');
    if (session.status === 'cancelled') return error(res, 400, 'This session is cancelled');
    if (!session.attendanceCodeHash || !session.attendanceCodeExpiresAt || session.attendanceCodeExpiresAt <= new Date()) {
      return error(res, 400, 'Attendance code is expired or unavailable');
    }
    if (hashCode(code) !== session.attendanceCodeHash) return error(res, 400, 'Invalid attendance code');

    const existing = await Attendance.findOne({ session: session._id, youth: req.user.id });
    if (existing) return success(res, 200, 'Attendance already recorded', existing);

    const status = new Date() > session.endAt ? 'late' : 'present';
    const record = await Attendance.create({
      session: session._id,
      course: session.course,
      organisation: session.organisation,
      youth: req.user.id,
      application: application._id,
      status,
      method: 'code',
      checkedInAt: new Date()
    });
    return success(res, 201, 'Attendance recorded', record);
  } catch (err) {
    if (err.code === 11000) {
      const record = await Attendance.findOne({ session: req.params.sessionId, youth: req.user.id });
      return success(res, 200, 'Attendance already recorded', record);
    }
    return error(res, 500, 'Unable to record attendance');
  }
};

const getAttendance = async (req, res) => {
  try {
    const { courseId, sessionId } = req.params;
    if (!isValidId(courseId) || !isValidId(sessionId)) return error(res, 400, 'Invalid course or session ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const session = await CourseSession.findOne({ _id: sessionId, course: course._id });
    if (!session) return error(res, 404, 'Session not found');
    const records = await Attendance.find({ session: session._id })
      .populate('youth', 'fullName email photo')
      .sort({ checkedInAt: 1 })
      .lean();
    return success(res, 200, 'Session attendance fetched', { session, records });
  } catch (err) {
    return error(res, 500, 'Unable to load attendance');
  }
};

const recordAttendanceManually = async (req, res) => {
  try {
    const { courseId, sessionId, youthId } = req.params;
    if (!isValidId(courseId) || !isValidId(sessionId) || !isValidId(youthId)) {
      return error(res, 400, 'Invalid course, session, or learner ID');
    }
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const session = await CourseSession.findOne({ _id: sessionId, course: course._id, organisation: course.organisation });
    if (!session) return error(res, 404, 'Session not found');
    const application = await Application.findOne({ youth: youthId, course: course._id, status: 'accepted' });
    if (!application) return error(res, 404, 'Accepted learner application not found');
    const status = req.body?.status;
    if (!['present', 'late', 'absent', 'excused'].includes(status)) {
      return error(res, 400, 'Invalid attendance status');
    }
    const record = await Attendance.findOneAndUpdate(
      { session: session._id, youth: youthId },
      {
        $set: {
          course: course._id,
          organisation: course.organisation,
          application: application._id,
          status,
          method: 'manual',
          recordedBy: req.user.id,
          checkedInAt: status === 'absent' || status === 'excused' ? null : new Date(),
          note: String(req.body?.note || '').trim().slice(0, 1000),
          correctedAt: new Date()
        },
        $setOnInsert: { session: session._id, youth: youthId }
      },
      { upsert: true, new: true, runValidators: true }
    );
    return success(res, 200, 'Attendance recorded', record);
  } catch (err) {
    return error(res, 500, 'Unable to record attendance');
  }
};

const loadLearnerLessonProgress = async (req, res) => {
  const { courseId, lessonId } = req.params;
  if (!isValidId(courseId) || !isValidId(lessonId)) {
    error(res, 400, 'Invalid course or lesson ID');
    return null;
  }
  const application = await Application.findOne({
    youth: req.user.id,
    course: courseId,
    status: 'accepted'
  });
  if (!application) {
    error(res, 403, 'Accepted course application required');
    return null;
  }
  const course = await Course.findById(courseId).select('curriculum');
  if (!course) {
    error(res, 404, 'Course not found');
    return null;
  }
  const lessonExists = (course.curriculum || []).some((section) => (
    (section.lessons || []).some((lesson) => String(lesson.id) === lessonId)
  ));
  if (!lessonExists) {
    error(res, 404, 'Lesson not found in this course');
    return null;
  }
  return { application, course };
};

const updateCurrentLesson = async (req, res) => {
  try {
    const result = await loadLearnerLessonProgress(req, res);
    if (!result) return;
    const { application } = result;
    const now = new Date();
    application.learningProgress = application.learningProgress || { completedLessons: [] };
    application.learningProgress.currentLessonId = req.params.lessonId;
    application.learningProgress.lastAccessedAt = now;
    application.learningProgress.updatedAt = now;
    await application.save();
    return success(res, 200, 'Current lesson saved.', {
      currentLessonId: req.params.lessonId,
      lastAccessedAt: now,
      updatedAt: now
    });
  } catch (err) {
    console.error('Unable to update current lesson:', err);
    return error(res, 500, 'Unable to save the current lesson');
  }
};

const completeLesson = async (req, res) => {
  try {
    const { courseId, lessonId } = req.params;
    const result = await loadLearnerLessonProgress(req, res);
    if (!result) return;
    const { application, course } = result;

    const existing = application.learningProgress?.completedLessons?.some((item) => item.lessonId === lessonId);
    const now = new Date();
    application.learningProgress = application.learningProgress || { completedLessons: [] };
    if (!existing) {
      application.learningProgress.completedLessons.push({ lessonId, completedAt: new Date() });
    }
    application.learningProgress.currentLessonId = lessonId;
    application.learningProgress.lastAccessedAt = now;
    application.learningProgress.updatedAt = now;
    await application.save();

    const totalLessons = (course.curriculum || []).reduce(
      (total, section) => total + (section.lessons?.length || 0),
      0
    );
    const completedLessons = application.learningProgress?.completedLessons?.length || 0;
    return success(res, 200, existing ? 'Lesson already completed' : 'Lesson completed', {
      lessonId,
      completedLessons,
      totalLessons,
      progressPercent: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
      updatedAt: application.learningProgress?.updatedAt || null
    });
  } catch (err) {
    console.error('Unable to update lesson progress:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to update lesson progress');
  }
};

const getOrganisationProgress = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!isValidId(courseId)) return error(res, 400, 'Invalid course ID');
    const course = await loadCourseForActor(req, courseId);
    if (!course) return error(res, 404, 'Course not found or not accessible');
    const applications = await Application.find({ course: course._id, status: 'accepted' })
      .populate('youth', 'fullName email photo')
      .select('youth learningProgress completionStatus')
      .lean();
    const totalLessons = (course.curriculum || []).reduce(
      (total, section) => total + (section.lessons?.length || 0),
      0
    );
    const learners = applications.map((application) => {
      const completed = Array.isArray(application.learningProgress?.completedLessons)
        ? application.learningProgress.completedLessons.length
        : 0;
      return {
        youth: application.youth,
        completedLessons: completed,
        totalLessons,
        progressPercent: totalLessons ? Math.round((completed / totalLessons) * 100) : 0,
        completionStatus: application.completionStatus || null,
        lastActivityAt: application.learningProgress?.updatedAt || null
      };
    });
    return success(res, 200, 'Organisation learner progress fetched', learners);
  } catch (err) {
    return error(res, 500, 'Unable to load learner progress');
  }
};

module.exports = {
  listSessions,
  createSession,
  updateSession,
  generateAttendanceCode,
  getLearnerSessions,
  checkInAttendance,
  getAttendance,
  recordAttendanceManually,
  updateCurrentLesson,
  completeLesson,
  getOrganisationProgress
};
