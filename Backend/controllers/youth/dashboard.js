const Application = require('../../models/Application');
const Attendance = require('../../models/Attendance');
const Certificate = require('../../models/Certificate');
const Course = require('../../models/course');
const CourseSession = require('../../models/CourseSession');
const { success, error } = require('../../utils/apiResponse');

const APPLICATION_FIELDS = [
  'course',
  'completionStatus',
  'completionMarkedAt',
  'createdAt',
  'timeline.status',
  'timeline.timestamp',
  'learningProgress.completedLessons',
  'learningProgress.currentLessonId',
  'learningProgress.lastAccessedAt',
  'assessmentSubmissions.id',
  'assessmentSubmissions.lessonId',
  'assessmentSubmissions.blockId',
  'assessmentSubmissions.submittedAt'
].join(' ');

const APPLICATION_COURSE_FIELDS = [
  'course',
  'completionStatus',
  'completionMarkedAt',
  'createdAt',
  'learningProgress.completedLessons',
  'learningProgress.currentLessonId',
  'learningProgress.lastAccessedAt'
].join(' ');

const COURSE_FIELDS = [
  'title',
  'coverImage',
  'organisation',
  'curriculum.id',
  'curriculum.title',
  'curriculum.lessons.id',
  'curriculum.lessons.title',
  'curriculum.lessons.contentBlocks.id',
  'curriculum.lessons.contentBlocks.type',
  'curriculum.lessons.contentBlocks.content.title',
  'curriculum.lessons.contentBlocks.content.kind',
  'curriculum.lessons.contentBlocks.content.dueAt'
].join(' ');

const COURSE_SUMMARY_FIELDS = [
  'title',
  'coverImage',
  'organisation',
  'curriculum.id',
  'curriculum.title',
  'curriculum.lessons.id',
  'curriculum.lessons.title'
].join(' ');

const toId = (value) => String(value?._id || value || '');

const getLearnerDashboardSummary = async (req, res) => {
  try {
    const now = new Date();
    const coursesOnly = req.query?.sections === 'courses';
    const applications = await Application.find({
      youth: req.user.id,
      status: 'accepted'
    })
      .select(coursesOnly ? APPLICATION_COURSE_FIELDS : APPLICATION_FIELDS)
      .sort({ createdAt: -1 })
      .lean();
    const courseIds = applications.map((application) => application.course).filter(Boolean);

    const courseQuery = courseIds.length
      ? Course.find({ _id: { $in: courseIds } })
        .select(coursesOnly ? COURSE_SUMMARY_FIELDS : COURSE_FIELDS)
        .populate('organisation', 'name')
        .lean()
      : Promise.resolve([]);
    const sessionQuery = !coursesOnly && courseIds.length
      ? CourseSession.find({
        course: { $in: courseIds },
        status: 'scheduled',
        startAt: { $gte: now }
      })
        .select('course title deliveryType startAt')
        .sort({ startAt: 1 })
        .limit(20)
        .lean()
      : Promise.resolve([]);
    const attendanceQuery = !coursesOnly && courseIds.length
      ? Attendance.find({
        youth: req.user.id,
        course: { $in: courseIds },
        status: { $in: ['present', 'late'] },
        checkedInAt: { $ne: null }
      })
        .select('course session status checkedInAt')
        .populate('session', 'title')
        .sort({ checkedInAt: -1 })
        .limit(20)
        .lean()
      : Promise.resolve([]);
    const certificateQuery = coursesOnly
      ? Promise.resolve([0, []])
      : Promise.all([
        Certificate.countDocuments({ youth: req.user.id, status: 'issued' }),
        Certificate.find({ youth: req.user.id, status: 'issued' })
          .select('issueDate snapshot.courseTitle')
          .sort({ issueDate: -1 })
          .limit(10)
          .lean()
      ]);

    const [
      coursesResult,
      sessionsResult,
      attendanceResult,
      certificatesResult
    ] = await Promise.allSettled([
      courseQuery,
      sessionQuery,
      attendanceQuery,
      certificateQuery
    ]);

    if (coursesResult.status === 'rejected') throw coursesResult.reason;

    const sectionErrors = [];
    const getOptionalValue = (result, section, message, fallback) => {
      if (result.status === 'fulfilled') return result.value;
      console.error(`Learner dashboard ${section} query failed:`, result.reason);
      sectionErrors.push({ section, message });
      return fallback;
    };
    const sessions = getOptionalValue(
      sessionsResult,
      'sessions',
      'Upcoming classroom sessions could not be loaded.',
      []
    );
    const attendance = getOptionalValue(
      attendanceResult,
      'activity',
      'Some recent learning activity could not be loaded.',
      []
    );
    const certificateResult = getOptionalValue(
      certificatesResult,
      'certificates',
      'Certificate summaries could not be loaded.',
      [0, []]
    );
    const [issuedCertificateCount, recentCertificates] = certificateResult;
    const courseById = new Map(
      coursesResult.value.map((course) => [toId(course._id), course])
    );
    const applicationByCourseId = new Map(
      applications.map((application) => [toId(application.course), application])
    );
    const courseRecords = applications.flatMap((application) => {
      const course = courseById.get(toId(application.course));
      if (!course) return [];

      const lessons = (course.curriculum || [])
        .flatMap((section) => section.lessons || []);
      const lessonById = new Map(lessons.map((lesson) => [toId(lesson.id), lesson]));
      const completedRecords = application.learningProgress?.completedLessons || [];
      const completedIds = new Set(
        completedRecords
          .filter((record) => lessonById.has(toId(record.lessonId)))
          .map((record) => toId(record.lessonId))
      );
      const totalLessons = lessons.length;
      const completedLessons = application.completionStatus === 'completed'
        ? totalLessons
        : completedIds.size;
      const progress = {
        completedLessons,
        totalLessons,
        percent: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
        lastAccessedAt: application.learningProgress?.lastAccessedAt || null
      };
      const currentLesson = lessonById.get(
        toId(application.learningProgress?.currentLessonId)
      );

      return [{
        application,
        course,
        lessons,
        lessonById,
        progress,
        currentLessonTitle: currentLesson?.title || ''
      }];
    });

    const courseSummaries = courseRecords.map((record) => ({
      applicationId: toId(record.application._id),
      courseId: toId(record.course._id),
      title: record.course.title || 'Enrolled course',
      coverImage: record.course.coverImage || null,
      organisationName: record.course.organisation?.name || '',
      completionStatus: record.application.completionStatus || null,
      enrolledAt: record.application.timeline?.find((entry) => entry.status === 'accepted')?.timestamp
        || record.application.createdAt
        || null,
      completionMarkedAt: record.application.completionMarkedAt || null,
      progress: {
        ...record.progress,
        currentLessonTitle: record.currentLessonTitle
      }
    }));

    const upcomingAssessments = coursesOnly ? [] : courseRecords.flatMap((record) => {
      if (record.application.completionStatus === 'completed') return [];
      const submittedAssessmentIds = new Set(
        (record.application.assessmentSubmissions || []).map((submission) => (
          `${toId(submission.lessonId)}:${toId(submission.blockId)}`
        ))
      );

      return record.lessons.flatMap((lesson) => (
        (lesson.contentBlocks || [])
          .filter((block) => (
            block.type === 'assessment'
            && !submittedAssessmentIds.has(`${toId(lesson.id)}:${toId(block.id)}`)
          ))
          .map((block) => ({
            id: `assessment-${toId(record.course._id)}-${toId(lesson.id)}-${toId(block.id)}`,
            title: block.content?.title || 'Learning assessment',
            courseId: toId(record.course._id),
            courseTitle: record.course.title || 'Enrolled course',
            type: block.content?.kind === 'assignment' ? 'Assignment' : 'Quiz',
            dueAt: block.content?.dueAt || null
          }))
      ));
    });

    const upcomingSessions = sessions.flatMap((session) => {
      const courseId = toId(session.course);
      const application = applicationByCourseId.get(courseId);
      const course = courseById.get(courseId);
      if (!application || !course || application.completionStatus === 'completed') return [];
      return [{
        id: toId(session._id),
        title: session.title,
        courseId,
        courseTitle: course.title || 'Enrolled course',
        deliveryType: session.deliveryType,
        startAt: session.startAt
      }];
    });

    const recentActivities = [];
    if (!coursesOnly) courseRecords.forEach((record) => {
      const courseId = toId(record.course._id);
      const courseTitle = record.course.title || 'Enrolled course';
      const { application, lessonById } = record;

      (application.timeline || [])
        .filter((entry) => entry.status === 'accepted' && entry.timestamp)
        .forEach((entry) => {
          recentActivities.push({
            id: `enrolled-${toId(application._id)}-${new Date(entry.timestamp).getTime()}`,
            title: 'Started a new course',
            courseTitle,
            date: entry.timestamp,
            type: 'Course'
          });
        });

      (application.learningProgress?.completedLessons || []).forEach((completed) => {
        const lesson = lessonById.get(toId(completed.lessonId));
        if (!lesson || !completed.completedAt) return;
        recentActivities.push({
          id: `lesson-${courseId}-${toId(lesson.id)}`,
          title: `Completed ${lesson.title || 'a lesson'}`,
          courseTitle,
          date: completed.completedAt,
          type: 'Lesson'
        });
      });

      (application.assessmentSubmissions || []).forEach((submission) => {
        const lesson = lessonById.get(toId(submission.lessonId));
        if (!lesson || !submission.submittedAt) return;
        const block = (lesson.contentBlocks || []).find(
          (item) => toId(item.id) === toId(submission.blockId)
        );
        recentActivities.push({
          id: `submission-${courseId}-${toId(submission.id)}`,
          title: `Submitted ${block?.content?.title || 'an assessment'}`,
          courseTitle,
          date: submission.submittedAt,
          type: 'Assessment'
        });
      });

      const lastAccessedAt = application.learningProgress?.lastAccessedAt;
      const currentLessonId = application.learningProgress?.currentLessonId;
      if (lastAccessedAt && currentLessonId) {
        const lesson = lessonById.get(toId(currentLessonId));
        recentActivities.push({
          id: `access-${courseId}`,
          title: lesson?.title ? `Continued ${lesson.title}` : 'Continued learning',
          courseTitle,
          date: lastAccessedAt,
          type: 'Course'
        });
      }
    });

    if (!coursesOnly) attendance.forEach((record) => {
      const course = courseById.get(toId(record.course));
      if (!course || !record.session?.title || !record.checkedInAt) return;
      recentActivities.push({
        id: `attendance-${toId(record._id)}`,
        title: `Attended ${record.session.title}`,
        courseTitle: course.title || 'Enrolled course',
        date: record.checkedInAt,
        type: 'Class'
      });
    });

    const certificates = (recentCertificates || []).map((certificate) => ({
      id: toId(certificate._id),
      courseTitle: certificate.snapshot?.courseTitle || 'Course certificate',
      issueDate: certificate.issueDate
    }));
    certificates.forEach((certificate) => {
      recentActivities.push({
        id: `certificate-${certificate.id}`,
        title: 'Earned a certificate',
        courseTitle: certificate.courseTitle,
        date: certificate.issueDate,
        type: 'Achievement'
      });
    });

    const sortByDateAscending = (left, right) => {
      if (!left.dueAt) return right.dueAt ? 1 : 0;
      if (!right.dueAt) return -1;
      return new Date(left.dueAt) - new Date(right.dueAt);
    };
    const validRecentActivities = recentActivities
      .filter((activity) => activity.date && !Number.isNaN(new Date(activity.date).getTime()))
      .sort((left, right) => new Date(right.date) - new Date(left.date))
      .slice(0, 6);

    return success(res, 200, 'Learner dashboard summary fetched', {
      includedSections: coursesOnly
        ? ['courses']
        : ['courses', 'sessions', 'assessments', 'activity', 'certificates'],
      courses: courseSummaries,
      upcomingSessions,
      upcomingAssessments: upcomingAssessments.sort(sortByDateAscending).slice(0, 20),
      recentActivities: validRecentActivities,
      certificates: {
        issuedCount: Number(issuedCertificateCount) || 0,
        recent: certificates.slice(0, 10)
      },
      sectionErrors
    });
  } catch (err) {
    console.error('Unable to build learner dashboard summary:', err);
    return error(res, 500, 'Unable to load learner dashboard summary.');
  }
};

module.exports = { getLearnerDashboardSummary };
