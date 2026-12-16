const test = require('node:test');
const assert = require('node:assert/strict');
const Course = require('../models/course');
const Application = require('../models/Application');
const CourseEngagement = require('../models/CourseEngagement');
const Organisation = require('../models/Organisation');
const User = require('../models/Users');
const youthCourses = require('../controllers/youth/courses');
const youthAssessments = require('../controllers/youth/assessments');
const organisationAssessments = require('../controllers/organisation/assessments');
const youthCoursesRouter = require('../routes/youth/courses');
const organisationCoursesRouter = require('../routes/organisation/courses');
const { protect } = require('../middleware/auth');
const { isYouth } = require('../middleware/isYouth');
const { isCurriculumManager } = require('../middleware/isCurriculumManager');

const courseId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const learnerId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const instructorId = 'cccccccccccccccccccccccc';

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

test('learner catalogue returns discovery fields without internal course data', async () => {
  const originalCourseFind = Course.find;
  const originalCourseCountDocuments = Course.countDocuments;
  const originalEngagementAggregate = CourseEngagement.aggregate;
  const originalUserFind = User.find;
  const originalOrganisationFind = Organisation.find;
  const commentId = 'eeeeeeeeeeeeeeeeeeeeeeee';
  const sourceCourse = {
    _id: courseId,
    title: 'Digital Skills',
    description: 'Learn practical tools.',
    category: 'technology',
    targetAudience: 'both',
    location: 'Kakuma',
    deliveryMode: 'hybrid',
    applicationDeadline: new Date('2027-01-01T00:00:00.000Z'),
    totalSlots: 20,
    filledSlots: 3,
    coverImage: '/api/images/cover',
    instructorInformation: { name: 'Course Instructor', title: 'Trainer', privateEmail: 'private@example.org' },
    organisation: {
      _id: 'dddddddddddddddddddddddd',
      name: 'Community Organisation',
      type: 'CBO',
      email: 'private@example.org',
      phoneNumber: '+10000000000'
    },
    assignedInstructor: { _id: instructorId, email: 'instructor@example.org' },
    enrolledStudents: [learnerId],
    groupChatId: 'private-group-id',
    internalAdminNotes: 'Private operations note',
    curriculum: [{
      title: 'Module',
      lessons: [{
        contentBlocks: [{
          type: 'assessment',
          content: {
            questions: [{ prompt: 'Question', correctAnswer: 'secret answer' }]
          }
        }]
      }]
    }]
  };
  let selectedFields = '';
  let capturedFilter;
  let capturedSkip;
  let capturedLimit;
  Course.find = (filter) => ({
    select(fields) {
      selectedFields = fields;
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    skip(value) {
      capturedSkip = value;
      return this;
    },
    limit(value) {
      capturedLimit = value;
      return this;
    },
    lean: async () => {
      capturedFilter = filter;
      return [sourceCourse];
    }
  });
  Course.countDocuments = async () => 1;
  CourseEngagement.aggregate = async () => [{
      course: courseId,
      reactionsCount: 0,
      commentsCount: 1,
      reactedByMe: false,
      recentComments: [{ _id: commentId, text: 'Useful course.', user: learnerId }]
    }];
  User.find = () => ({
    select() {
      return this;
    },
    lean: async () => [{ _id: learnerId, fullName: 'Learner', photo: null }]
  });
  Organisation.find = () => ({
    select() {
      return this;
    },
    lean: async () => []
  });

  try {
    const response = makeResponse();
    await youthCourses.getAllCourses({
      query: { page: '1', limit: '12' },
      user: { id: learnerId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.ok(selectedFields.includes('title'));
    assert.ok(selectedFields.includes('coverImage'));
    for (const privateField of ['assignedInstructor', 'enrolledStudents', 'groupChatId', 'curriculum']) {
      assert.equal(selectedFields.includes(privateField), false);
      assert.equal(privateField in response.body.data.courses[0], false);
    }
    assert.equal(response.body.data.courses[0].title, 'Digital Skills');
    assert.equal(response.body.data.courses[0].organisation.name, 'Community Organisation');
    assert.equal('email' in response.body.data.courses[0].organisation, false);
    assert.equal('phoneNumber' in response.body.data.courses[0].organisation, false);
    assert.equal('privateEmail' in response.body.data.courses[0].instructorInformation, false);
    const serializedResponse = JSON.stringify(response.body.data.courses);
    assert.equal(serializedResponse.includes('secret answer'), false);
    assert.equal(serializedResponse.includes(learnerId), false);
    assert.equal(response.body.data.courses[0].engagement.recentComments[0].user._id, undefined);
    assert.equal('internalAdminNotes' in response.body.data.courses[0], false);
    assert.deepEqual(response.body.data.pagination, { page: 1, limit: 12, total: 1, pageCount: 1 });
    assert.equal(capturedSkip, 0);
    assert.equal(capturedLimit, 12);
    assert.equal(capturedFilter.status, 'published');
  } finally {
    Course.find = originalCourseFind;
    Course.countDocuments = originalCourseCountDocuments;
    CourseEngagement.aggregate = originalEngagementAggregate;
    User.find = originalUserFind;
    Organisation.find = originalOrganisationFind;
  }
});

test('learner course detail uses the same safe organization and curriculum projections', async () => {
  const originalFindOne = Course.findOne;
  const sourceCourse = {
    _id: courseId,
    title: 'Digital Skills',
    description: 'Course description',
    category: 'technology',
    applicationQuestions: [{
      question: 'Why join?',
      fieldType: 'textarea',
      isRequired: true,
      options: [],
      privateAnswerData: 'must not leak'
    }],
    organisation: {
      _id: 'dddddddddddddddddddddddd',
      name: 'Community Organisation',
      type: 'CBO',
      email: 'private@example.org',
      phoneNumber: '+10000000000'
    },
    assignedInstructor: { _id: instructorId, email: 'instructor@example.org' },
    enrolledStudents: [learnerId],
    internalAdminNotes: 'Private operations note',
    curriculum: [{
      id: 'eeeeeeeeeeeeeeeeeeeeeeee',
      order: 0,
      title: 'Module',
      lessons: [{
        id: 'ffffffffffffffffffffffff',
        order: 0,
        itemType: 'quiz',
        title: 'Module quiz',
        description: 'Quiz summary',
        contentBlocks: [{
          type: 'assessment',
          content: {
            questions: [{ prompt: 'Question', correctAnswer: 'secret answer' }]
          }
        }]
      }]
    }]
  };
  Course.findOne = () => ({
    select() {
      return this;
    },
    populate: async () => ({
      toObject: () => sourceCourse
    })
  });

  try {
    const response = makeResponse();
    await youthCourses.getCourse({ params: { id: courseId }, user: { id: learnerId } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.organisation.name, 'Community Organisation');
    assert.equal('email' in response.body.data.organisation, false);
    assert.equal('phoneNumber' in response.body.data.organisation, false);
    assert.equal(response.body.data.curriculum[0].lessons[0].itemType, 'quiz');
    assert.equal('contentBlocks' in response.body.data.curriculum[0].lessons[0], false);
    assert.equal(response.body.data.applicationQuestions[0].privateAnswerData, undefined);
    assert.equal('assignedInstructor' in response.body.data, false);
    assert.equal('enrolledStudents' in response.body.data, false);
    assert.equal('internalAdminNotes' in response.body.data, false);
  } finally {
    Course.findOne = originalFindOne;
  }
});

test('learner assessment endpoints omit answer keys and withhold unpublished grades', async () => {
  const originalApplicationFindOne = Application.findOne;
  const originalApplicationFind = Application.find;
  const originalCourseFindById = Course.findById;
  const assessmentBlock = {
    id: '111111111111111111111111',
    type: 'assessment',
    content: {
      title: 'Knowledge check',
      kind: 'quiz',
      maxMarks: 10,
      questions: [{ id: '222222222222222222222222', prompt: 'Question?', correctAnswer: 'secret' }]
    }
  };
  const course = {
    _id: courseId,
    title: 'Digital Skills',
    curriculum: [{
      title: 'Module',
      lessons: [{ id: '333333333333333333333333', title: 'Lesson', contentBlocks: [assessmentBlock] }]
    }]
  };
  const application = {
    assessmentSubmissions: [{
      id: '444444444444444444444444',
      lessonId: '333333333333333333333333',
      blockId: assessmentBlock.id,
      status: 'under_review',
      score: 8,
      feedback: 'Private until published',
      gradePublished: false,
      submittedAt: new Date('2027-01-01T00:00:00.000Z')
    }]
  };
  Application.findOne = async () => application;
  Course.findById = () => ({
    select: async () => course
  });
  Application.find = () => ({
    select() {
      return this;
    },
    populate: async () => [{
      course,
      assessmentSubmissions: application.assessmentSubmissions
    }]
  });

  try {
    const response = makeResponse();
    await youthAssessments.getLearnerAssessments({
      params: { courseId },
      user: { id: learnerId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.assessments[0].result, null);
    assert.equal(JSON.stringify(response.body.data).includes('secret'), false);
    assert.equal(JSON.stringify(response.body.data).includes('Private until published'), false);

    const gradebookResponse = makeResponse();
    await youthAssessments.getLearnerGradebook({ user: { id: learnerId } }, gradebookResponse);
    assert.equal(gradebookResponse.statusCode, 200);
    assert.equal(gradebookResponse.body.data[0].assessments[0].status, 'Pending');
    assert.equal(gradebookResponse.body.data[0].assessments[0].score, null);
    assert.equal(JSON.stringify(gradebookResponse.body.data).includes('secret'), false);
  } finally {
    Application.findOne = originalApplicationFindOne;
    Application.find = originalApplicationFind;
    Course.findById = originalCourseFindById;
  }
});

test('published assessment grades appear to learners without exposing answer keys', async () => {
  const originalApplicationFindOne = Application.findOne;
  const originalCourseFindById = Course.findById;
  const block = {
    id: '111111111111111111111111',
    type: 'assessment',
    content: {
      title: 'Knowledge check',
      kind: 'quiz',
      questions: [{ prompt: 'Question?', correctAnswer: 'secret' }]
    }
  };
  const publishedSubmission = {
    id: '444444444444444444444444',
    lessonId: '333333333333333333333333',
    blockId: block.id,
    status: 'graded',
    score: 8,
    maxMarks: 10,
    feedback: 'Well done',
    gradePublished: true,
    publishedAt: new Date('2027-01-02T00:00:00.000Z')
  };
  Application.findOne = async () => ({ assessmentSubmissions: [publishedSubmission] });
  Course.findById = () => ({
    select: async () => ({
      _id: courseId,
      title: 'Digital Skills',
      curriculum: [{
        title: 'Module',
        lessons: [{
          id: '333333333333333333333333',
          title: 'Lesson',
          contentBlocks: [block]
        }]
      }]
    })
  });

  try {
    const response = makeResponse();
    await youthAssessments.getLearnerAssessments({
      params: { courseId },
      user: { id: learnerId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.assessments[0].result.score, 8);
    assert.equal(response.body.data.assessments[0].result.feedback, 'Well done');
    assert.equal(JSON.stringify(response.body.data).includes('secret'), false);
  } finally {
    Application.findOne = originalApplicationFindOne;
    Course.findById = originalCourseFindById;
  }
});

test('authorized instructors retain assessment answer keys in the grading workspace', async () => {
  const originalCourseFindOne = Course.findOne;
  const originalApplicationFind = Application.find;
  const course = {
    _id: courseId,
    assignedInstructor: instructorId,
    curriculum: [{
      title: 'Module',
      lessons: [{
        id: '333333333333333333333333',
        title: 'Lesson',
        contentBlocks: [{
          id: '111111111111111111111111',
          type: 'assessment',
          content: {
            title: 'Knowledge check',
            questions: [{ prompt: 'Question?', correctAnswer: 'secret' }]
          }
        }]
      }]
    }]
  };
  Course.findOne = async () => course;
  Application.find = () => ({
    select() {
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
    lean: async () => [{
      youth: { fullName: 'Learner', email: 'learner@example.org' },
      assessmentSubmissions: [{
        id: '444444444444444444444444',
        blockId: '111111111111111111111111',
        status: 'submitted',
        submittedAt: new Date()
      }]
    }]
  });

  try {
    const route = organisationCoursesRouter.stack.find((layer) => (
      layer.route
      && layer.route.path === '/:courseId/assessments/submissions'
      && layer.route.methods.get
    ));
    assert.deepEqual(
      route.route.stack.map((layer) => layer.handle),
      [protect, isCurriculumManager, organisationAssessments.getAssessmentSubmissions]
    );

    const response = makeResponse();
    await organisationAssessments.getAssessmentSubmissions({
      params: { courseId },
      organizationId: 'dddddddddddddddddddddddd',
      curriculumActor: { _id: instructorId, role: 'staff' }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(
      response.body.data[0].assessment.questions[0].correctAnswer,
      'secret'
    );
  } finally {
    Course.findOne = originalCourseFindOne;
    Application.find = originalApplicationFind;
  }
});

test('learner course catalogue and classroom routes retain learner authentication', () => {
  const catalogueRoute = youthCoursesRouter.stack.find((layer) => (
    layer.route
    && layer.route.path === '/'
    && layer.route.methods.get
  ));
  assert.deepEqual(
    catalogueRoute.route.stack.map((layer) => layer.handle),
    [protect, isYouth, youthCourses.getAllCourses]
  );
});
