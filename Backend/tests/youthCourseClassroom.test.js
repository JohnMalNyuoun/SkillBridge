const test = require('node:test');
const assert = require('node:assert/strict');
const Application = require('../models/Application');
const Course = require('../models/course');
const { protect } = require('../middleware/auth');
const { isYouth } = require('../middleware/isYouth');
const youthCoursesRouter = require('../routes/youth/courses');
const { getCourseClassroom } = require('../controllers/youth/courses');

const learnerId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const otherLearnerId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const courseId = 'cccccccccccccccccccccccc';
const lessonId = 'dddddddddddddddddddddddd';
const completedAt = new Date('2026-12-01T10:00:00.000Z');
const updatedAt = new Date('2026-12-01T10:05:00.000Z');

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

const makeQuery = (value) => ({
  select() {
    return this;
  },
  lean: async () => value
});

const runClassroomRequest = async ({
  application,
  course,
  params = { courseId },
  user = { id: learnerId, role: 'youth' },
  body
}) => {
  const originals = {
    applicationFindOne: Application.findOne,
    courseFindById: Course.findById
  };
  const calls = {
    applicationFilters: [],
    courseIds: []
  };

  Application.findOne = (filter) => {
    calls.applicationFilters.push(filter);
    const matches = application
      && String(application.youth) === String(filter.youth)
      && String(application.course) === String(filter.course)
      && application.status === filter.status;
    return makeQuery(matches ? application : null);
  };
  Course.findById = (id) => {
    calls.courseIds.push(String(id));
    return makeQuery(course);
  };

  try {
    const res = makeResponse();
    await getCourseClassroom({ params, user, body }, res);
    return { res, calls };
  } finally {
    Application.findOne = originals.applicationFindOne;
    Course.findById = originals.courseFindById;
  }
};

const acceptedApplication = (overrides = {}) => ({
  youth: learnerId,
  course: courseId,
  status: 'accepted',
  learningProgress: {
    completedLessons: [{ lessonId, completedAt }],
    updatedAt
  },
  ...overrides
});

const classroomCourse = (overrides = {}) => ({
  _id: courseId,
  title: 'Foundations',
  description: 'Course overview',
  category: 'technology',
  deliveryMode: 'hybrid',
  location: 'Nairobi',
  startDate: new Date('2026-12-10T00:00:00.000Z'),
  endDate: new Date('2027-01-10T00:00:00.000Z'),
  coverImage: 'https://example.org/course.png',
  curriculum: [{
    id: 'eeeeeeeeeeeeeeeeeeeeeeee',
    order: 0,
    title: 'Getting started',
    description: 'Introduction section',
    lessons: [{
      id: lessonId,
      order: 0,
      title: 'Welcome',
      description: 'Welcome lesson',
      videoUrl: 'https://example.org/welcome',
      resources: [{ title: 'Guide', url: 'https://example.org/guide' }]
    }]
  }],
  enrolledStudents: [otherLearnerId],
  applicationQuestions: [{ question: 'Private application question' }],
  internalAdminNotes: 'Do not expose',
  ...overrides
});

test('classroom route uses existing authentication and youth middleware', () => {
  const route = youthCoursesRouter.stack.find((layer) => (
    layer.route
    && layer.route.path === '/:courseId/classroom'
    && layer.route.methods.get
  ));

  assert.ok(route);
  assert.deepEqual(
    route.route.stack.map((layer) => layer.handle),
    [protect, isYouth, getCourseClassroom]
  );
});

test('accepted learner receives safe course curriculum and only their saved progress', async () => {
  const application = acceptedApplication();
  const course = classroomCourse();
  const { res, calls } = await runClassroomRequest({ application, course });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(calls.applicationFilters, [{
    youth: learnerId,
    course: courseId,
    status: 'accepted'
  }]);
  assert.deepEqual(calls.courseIds, [courseId]);
  assert.deepEqual(res.body.data.course.curriculum, [{
    id: 'eeeeeeeeeeeeeeeeeeeeeeee',
    order: 0,
    title: 'Getting started',
    description: 'Introduction section',
    lessons: [{
      id: lessonId,
      order: 0,
      title: 'Welcome',
      description: 'Welcome lesson',
      videoUrl: 'https://example.org/welcome',
      resources: [{ title: 'Guide', url: 'https://example.org/guide' }]
    }]
  }]);
  assert.deepEqual(res.body.data.learningProgress, {
    completedLessons: [{ lessonId, completedAt }],
    updatedAt
  });
  assert.equal('enrolledStudents' in res.body.data.course, false);
  assert.equal('applicationQuestions' in res.body.data.course, false);
  assert.equal('internalAdminNotes' in res.body.data.course, false);
});

test('classroom exposes assessment prompts but not answer keys or private grading configuration', async () => {
  const { res } = await runClassroomRequest({
    application: acceptedApplication(),
    course: classroomCourse({
      curriculum: [{
        id: 'eeeeeeeeeeeeeeeeeeeeeeee',
        order: 0,
        title: 'Assessments',
        lessons: [{
          id: lessonId,
          order: 0,
          title: 'Knowledge check',
          contentBlocks: [{
            id: 'ffffffffffffffffffffffff',
            order: 0,
            version: 1,
            type: 'assessment',
            content: {
              kind: 'quiz',
              title: 'Public health quiz',
              instructions: 'Choose the best answer.',
              maxMarks: 10,
              dueDate: '2027-01-01T00:00:00.000Z',
              allowedFormats: ['written'],
              gradingMethod: 'manual',
              assignedInstructor: 'private-instructor-id',
              rubric: [{ title: 'Internal rubric', maximumMarks: 10 }],
              privateAssessmentNote: 'Do not expose',
              questions: [{
                id: '111111111111111111111111',
                prompt: 'What is public health?',
                type: 'multiple_choice',
                options: ['A', 'B'],
                points: 10,
                correctAnswer: 'A',
                internalAnswerNote: 'Private'
              }]
            }
          }]
        }]
      }]
    })
  });

  assert.equal(res.statusCode, 200);
  const block = res.body.data.course.curriculum[0].lessons[0].contentBlocks[0];
  assert.equal(block.content.questions[0].prompt, 'What is public health?');
  assert.deepEqual(block.content.questions[0].options, ['A', 'B']);
  assert.equal(block.content.questions[0].correctAnswer, undefined);
  assert.equal(block.content.questions[0].internalAnswerNote, undefined);
  assert.equal(block.content.maxMarks, 10);
  assert.deepEqual(block.content.allowedFormats, ['written']);
  assert.equal(block.content.assignedInstructor, undefined);
  assert.equal(block.content.gradingMethod, undefined);
  assert.equal(block.content.rubric, undefined);
  assert.equal(block.content.privateAssessmentNote, undefined);
});

test('another learner application cannot grant access', async () => {
  const { res, calls } = await runClassroomRequest({
    application: acceptedApplication({ youth: otherLearnerId }),
    course: classroomCourse()
  });

  assert.equal(res.statusCode, 404);
  assert.deepEqual(calls.applicationFilters, [{
    youth: learnerId,
    course: courseId,
    status: 'accepted'
  }]);
  assert.deepEqual(calls.courseIds, []);
});

test('client-supplied learner IDs cannot override authenticated identity', async () => {
  const { res, calls } = await runClassroomRequest({
    application: acceptedApplication({ youth: otherLearnerId }),
    course: classroomCourse(),
    body: { learnerId: otherLearnerId },
    params: { courseId, learnerId: otherLearnerId }
  });

  assert.equal(res.statusCode, 404);
  assert.equal(calls.applicationFilters[0].youth, learnerId);
  assert.deepEqual(calls.courseIds, []);
});

test('missing and non-accepted applications return 404 without loading the course', async (t) => {
  await t.test('missing application', async () => {
    const { res, calls } = await runClassroomRequest({
      application: null,
      course: classroomCourse()
    });
    assert.equal(res.statusCode, 404);
    assert.deepEqual(calls.courseIds, []);
  });

  for (const status of ['submitted', 'rejected', 'withdrawn']) {
    await t.test(`${status} application`, async () => {
      const { res, calls } = await runClassroomRequest({
        application: acceptedApplication({ status }),
        course: classroomCourse()
      });
      assert.equal(res.statusCode, 404);
      assert.deepEqual(calls.courseIds, []);
    });
  }
});

test('accepted application with a missing course returns 404', async () => {
  const { res, calls } = await runClassroomRequest({
    application: acceptedApplication(),
    course: null
  });

  assert.equal(res.statusCode, 404);
  assert.deepEqual(calls.courseIds, [courseId]);
});

test('invalid course ID returns 400 without querying either model', async () => {
  const { res, calls } = await runClassroomRequest({
    application: acceptedApplication(),
    course: classroomCourse(),
    params: { courseId: 'not-an-object-id' }
  });

  assert.equal(res.statusCode, 400);
  assert.deepEqual(calls.applicationFilters, []);
  assert.deepEqual(calls.courseIds, []);
});

test('legacy application without progress returns empty progress without persisting defaults', async () => {
  const application = acceptedApplication();
  delete application.learningProgress;
  const { res } = await runClassroomRequest({
    application,
    course: classroomCourse()
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.learningProgress, {
    completedLessons: [],
    updatedAt: null
  });
  assert.equal('learningProgress' in application, false);
});

test('legacy course without curriculum returns an empty curriculum', async () => {
  const course = classroomCourse();
  delete course.curriculum;
  const { res } = await runClassroomRequest({
    application: acceptedApplication(),
    course
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.course.curriculum, []);
});

test('classroom retrieval does not save or change Application or Course fields', async () => {
  const application = acceptedApplication({
    completionStatus: 'enrolled'
  });
  const course = classroomCourse();
  const applicationBefore = structuredClone(application);
  const courseBefore = structuredClone(course);
  const originalApplicationSave = Object.getOwnPropertyDescriptor(Application.prototype, 'save');
  const originalCourseSave = Object.getOwnPropertyDescriptor(Course.prototype, 'save');
  let saveCount = 0;
  Application.prototype.save = async () => {
    saveCount += 1;
  };
  Course.prototype.save = async () => {
    saveCount += 1;
  };

  try {
    const { res } = await runClassroomRequest({ application, course });
    assert.equal(res.statusCode, 200);
  } finally {
    if (originalApplicationSave) {
      Object.defineProperty(Application.prototype, 'save', originalApplicationSave);
    } else {
      delete Application.prototype.save;
    }
    if (originalCourseSave) {
      Object.defineProperty(Course.prototype, 'save', originalCourseSave);
    } else {
      delete Course.prototype.save;
    }
  }

  assert.equal(saveCount, 0);
  assert.deepEqual(application, applicationBefore);
  assert.deepEqual(course, courseBefore);
  assert.equal(application.status, 'accepted');
  assert.equal(application.completionStatus, 'enrolled');
});
