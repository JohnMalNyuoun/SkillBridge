const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const Application = require('../models/Application');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const Course = require('../models/course');
const CourseSession = require('../models/CourseSession');
const User = require('../models/Users');
const { protect } = require('../middleware/auth');
const { isYouth } = require('../middleware/isYouth');
const { getLearnerDashboardSummary } = require('../controllers/youth/dashboard');
const youthDashboardRouter = require('../routes/youth/dashboard');

const learnerId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const courseId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const secondCourseId = 'cccccccccccccccccccccccc';
const lessonId = 'dddddddddddddddddddddddd';
const assessmentId = 'eeeeeeeeeeeeeeeeeeeeeeee';

const makeResponse = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

const makeQuery = (value, failure) => ({
  select(selection) {
    this.selection = selection;
    return this;
  },
  populate() {
    return this;
  },
  sort() {
    return this;
  },
  limit() {
    return this;
  },
  lean() {
    return failure ? Promise.reject(failure) : Promise.resolve(value);
  }
});

const courseFixture = (id, title, lessons) => ({
  _id: id,
  title,
  coverImage: `https://example.org/${id}.jpg`,
  organisation: { name: 'Training organisation' },
  curriculum: [{ title: 'Section', lessons }]
});

const lessonFixture = (id, title, contentBlocks = []) => ({
  id,
  title,
  contentBlocks
});

const applicationFixture = (id, course, overrides = {}) => ({
  _id: id,
  youth: learnerId,
  course,
  status: 'accepted',
  completionStatus: 'enrolled',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  timeline: [{ status: 'accepted', timestamp: new Date('2026-01-02T00:00:00.000Z') }],
  learningProgress: { completedLessons: [] },
  assessmentSubmissions: [],
  ...overrides
});

const runSummary = async ({
  applications = [],
  courses = [],
  sessions = [],
  attendance = [],
  certificates = [],
  certificateCount = certificates.length,
  failures = {},
  sections
} = {}) => {
  const originals = {
    applicationFind: Application.find,
    courseFind: Course.find,
    sessionFind: CourseSession.find,
    attendanceFind: Attendance.find,
    certificateFind: Certificate.find,
    certificateCount: Certificate.countDocuments
  };
  const calls = {
    applicationFilters: [],
    applicationProjection: '',
    courseFilters: [],
    courseProjection: '',
    sessionFilters: [],
    attendanceFilters: [],
    certificateFilters: [],
    certificateCountFilters: []
  };

  Application.find = (filter) => {
    calls.applicationFilters.push(filter);
    const query = makeQuery(applications);
    query.select = (selection) => {
      calls.applicationProjection = selection;
      return query;
    };
    return query;
  };
  Course.find = (filter) => {
    calls.courseFilters.push(filter);
    const query = makeQuery(courses, failures.courses);
    const select = query.select;
    query.select = (selection) => {
      calls.courseProjection = selection;
      return select.call(query, selection);
    };
    return query;
  };
  CourseSession.find = (filter) => {
    calls.sessionFilters.push(filter);
    return makeQuery(sessions, failures.sessions);
  };
  Attendance.find = (filter) => {
    calls.attendanceFilters.push(filter);
    return makeQuery(attendance, failures.attendance);
  };
  Certificate.find = (filter) => {
    calls.certificateFilters.push(filter);
    return makeQuery(certificates, failures.certificates);
  };
  Certificate.countDocuments = (filter) => {
    calls.certificateCountFilters.push(filter);
    return failures.certificates
      ? Promise.reject(failures.certificates)
      : Promise.resolve(certificateCount);
  };

  try {
    const response = makeResponse();
    await getLearnerDashboardSummary({
      user: { id: learnerId, role: 'youth' },
      query: sections ? { sections } : {}
    }, response);
    return { response, calls };
  } finally {
    Application.find = originals.applicationFind;
    Course.find = originals.courseFind;
    CourseSession.find = originals.sessionFind;
    Attendance.find = originals.attendanceFind;
    Certificate.find = originals.certificateFind;
    Certificate.countDocuments = originals.certificateCount;
  }
};

test('dashboard summary route preserves learner authentication and authorization middleware', () => {
  const route = youthDashboardRouter.stack.find((layer) => (
    layer.route
    && layer.route.path === '/summary'
    && layer.route.methods.get
  ));

  assert.ok(route);
  assert.deepEqual(
    route.route.stack.map((layer) => layer.handle),
    [protect, isYouth, getLearnerDashboardSummary]
  );
});

test('learner with no accepted courses gets an empty course summary without course/session queries', async () => {
  const { response, calls } = await runSummary();

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.data.courses, []);
  assert.deepEqual(response.body.data.upcomingSessions, []);
  assert.deepEqual(calls.applicationFilters, [{ youth: learnerId, status: 'accepted' }]);
  assert.deepEqual(calls.courseFilters, []);
  assert.deepEqual(calls.sessionFilters, []);
  assert.deepEqual(calls.attendanceFilters, []);
});

test('one learner course returns compact progress, upcoming sessions, assessments and certificates', async () => {
  const application = applicationFixture('application-1', courseId, {
    learningProgress: {
      completedLessons: [{ lessonId, completedAt: new Date('2026-02-01T00:00:00.000Z') }],
      currentLessonId: lessonId,
      lastAccessedAt: new Date('2026-02-02T00:00:00.000Z')
    }
  });
  const course = courseFixture(courseId, 'Digital Skills', [
    lessonFixture(lessonId, 'First lesson', [{
      id: assessmentId,
      type: 'assessment',
      content: { title: 'First quiz', kind: 'quiz', dueAt: new Date('2099-05-01T00:00:00.000Z') }
    }])
  ]);
  const sessionId = 'ffffffffffffffffffffffff';
  const { response, calls } = await runSummary({
    applications: [application],
    courses: [course],
    sessions: [{
      _id: sessionId,
      course: courseId,
      title: 'Upcoming workshop',
      deliveryType: 'physical',
      startAt: new Date('2099-05-02T00:00:00.000Z')
    }],
    certificates: [{
      _id: '111111111111111111111111',
      issueDate: new Date('2026-03-01T00:00:00.000Z'),
      snapshot: { courseTitle: 'Digital Skills' }
    }],
    certificateCount: 1
  });
  const data = response.body.data;

  assert.equal(response.statusCode, 200);
  assert.equal(data.courses.length, 1);
  assert.deepEqual(data.courses[0].progress, {
    completedLessons: 1,
    totalLessons: 1,
    percent: 100,
    lastAccessedAt: application.learningProgress.lastAccessedAt,
    currentLessonTitle: 'First lesson'
  });
  assert.equal(data.upcomingSessions[0].title, 'Upcoming workshop');
  assert.equal(data.upcomingAssessments[0].title, 'First quiz');
  assert.equal(data.certificates.issuedCount, 1);
  assert.equal(data.certificates.recent[0].courseTitle, 'Digital Skills');
  assert.equal('curriculum' in data.courses[0], false);
  assert.equal(JSON.stringify(data).includes('contentBlocks'), false);
  assert.equal(JSON.stringify(data).includes('videoUrl'), false);
  assert.equal(calls.sessionFilters.length, 1);
  assert.deepEqual(calls.sessionFilters[0].course, { $in: [courseId] });
  assert.equal(calls.courseProjection.includes('videoUrl'), false);
});

test('multiple accepted courses are fetched in one batch and completed course progress is complete', async () => {
  const firstLessonId = '222222222222222222222222';
  const secondLessonId = '333333333333333333333333';
  const applications = [
    applicationFixture('application-1', courseId, {
      learningProgress: {
        completedLessons: [{ lessonId: firstLessonId, completedAt: new Date('2026-02-01T00:00:00.000Z') }]
      }
    }),
    applicationFixture('application-2', secondCourseId, {
      completionStatus: 'completed',
      completionMarkedAt: new Date('2026-03-01T00:00:00.000Z')
    })
  ];
  const { response, calls } = await runSummary({
    applications,
    courses: [
      courseFixture(courseId, 'Course One', [lessonFixture(firstLessonId, 'Lesson one')]),
      courseFixture(secondCourseId, 'Course Two', [lessonFixture(secondLessonId, 'Lesson two')])
    ]
  });

  assert.equal(response.body.data.courses.length, 2);
  assert.deepEqual(response.body.data.courses.map((course) => course.progress.completedLessons), [1, 1]);
  assert.deepEqual(calls.courseFilters, [{ _id: { $in: [courseId, secondCourseId] } }]);
  assert.equal(calls.sessionFilters.length, 1);
  assert.deepEqual(calls.sessionFilters[0].course, { $in: [courseId, secondCourseId] });
  assert.equal(calls.sessionFilters[0].status, 'scheduled');
  assert.ok(calls.sessionFilters[0].startAt.$gte instanceof Date);
  assert.deepEqual(calls.attendanceFilters[0], {
    youth: learnerId,
    course: { $in: [courseId, secondCourseId] },
    status: { $in: ['present', 'late'] },
    checkedInAt: { $ne: null }
  });
  assert.deepEqual(calls.certificateFilters, [{ youth: learnerId, status: 'issued' }]);
  assert.deepEqual(calls.certificateCountFilters, [{ youth: learnerId, status: 'issued' }]);
});

test('courses-only summary avoids dashboard activity queries and curriculum content', async () => {
  const { response, calls } = await runSummary({
    applications: [applicationFixture('application-1', courseId)],
    courses: [courseFixture(courseId, 'Course One', [lessonFixture(lessonId, 'Lesson one')])],
    sections: 'courses'
  });
  const data = response.body.data;

  assert.equal(response.statusCode, 200);
  assert.equal(data.courses.length, 1);
  assert.deepEqual(data.includedSections, ['courses']);
  assert.deepEqual(data.upcomingSessions, []);
  assert.deepEqual(data.upcomingAssessments, []);
  assert.deepEqual(data.certificates, { issuedCount: 0, recent: [] });
  assert.deepEqual(calls.sessionFilters, []);
  assert.deepEqual(calls.attendanceFilters, []);
  assert.deepEqual(calls.certificateFilters, []);
  assert.deepEqual(calls.certificateCountFilters, []);
  assert.equal(calls.applicationProjection.includes('assessmentSubmissions'), false);
  assert.equal(calls.courseProjection.includes('contentBlocks'), false);
});

test('optional session, attendance, or certificate failures are reported without failing the course summary', async () => {
  const { response } = await runSummary({
    applications: [applicationFixture('application-1', courseId)],
    courses: [courseFixture(courseId, 'Course One', [])],
    failures: {
      sessions: new Error('sessions unavailable'),
      certificates: new Error('certificates unavailable')
    }
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.courses.length, 1);
  assert.deepEqual(response.body.data.upcomingSessions, []);
  assert.deepEqual(response.body.data.certificates, { issuedCount: 0, recent: [] });
  assert.deepEqual(
    response.body.data.sectionErrors.map((section) => section.section).sort(),
    ['certificates', 'sessions']
  );
});

const runRoute = async (handlers, req, res, index = 0) => {
  if (index >= handlers.length) return;
  let nextPromise;
  const next = (err) => {
    if (err) {
      nextPromise = Promise.reject(err);
      return nextPromise;
    }
    nextPromise = runRoute(handlers, req, res, index + 1);
    return nextPromise;
  };
  await handlers[index](req, res, next);
  if (nextPromise) await nextPromise;
};

test('dashboard endpoint rejects unauthenticated and suspended learners', async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const secret = 'dashboard-auth-test-secret';
  const route = youthDashboardRouter.stack.find((layer) => (
    layer.route?.path === '/summary' && layer.route.methods.get
  ));
  const handlers = route.route.stack.map((layer) => layer.handle);
  process.env.JWT_SECRET = secret;

  try {
    await t.test('unauthenticated request is rejected before the controller', async () => {
      const response = makeResponse();
      await runRoute(handlers, { headers: {} }, response);
      assert.equal(response.statusCode, 401);
    });

    await t.test('suspended account is rejected before the controller', async () => {
      User.findById = () => ({
        select: async () => ({
          role: 'youth',
          isActive: true,
          isSuspended: true,
          tokenVersion: 0
        })
      });
      const token = jwt.sign({ id: learnerId, role: 'youth', tokenVersion: 0 }, secret);
      const response = makeResponse();
      await runRoute(
        handlers,
        { headers: { authorization: `Bearer ${token}` } },
        response
      );
      assert.equal(response.statusCode, 403);
    });
  } finally {
    User.findById = originalFindById;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
