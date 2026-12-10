const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Course = require('../models/course');
const Application = require('../models/Application');

const makeCourse = (overrides = {}) => ({
  organisation: new mongoose.Types.ObjectId(),
  title: 'Learning foundations',
  description: 'An existing course description.',
  category: 'technology',
  targetAudience: 'both',
  location: 'Kakuma',
  deliveryMode: 'online',
  startDate: new Date('2026-01-01T00:00:00.000Z'),
  endDate: new Date('2026-02-01T00:00:00.000Z'),
  applicationDeadline: new Date('2025-12-20T00:00:00.000Z'),
  totalSlots: 20,
  ...overrides
});

const makeCurriculum = (sectionCount = 1, lessonsPerSection = 1) => (
  Array.from({ length: sectionCount }, (_, sectionIndex) => ({
    order: sectionIndex,
    title: `Section ${sectionIndex + 1}`,
    lessons: Array.from({ length: lessonsPerSection }, (_, lessonIndex) => ({
      order: lessonIndex,
      title: `Lesson ${lessonIndex + 1}`
    }))
  }))
);

const makeApplication = (overrides = {}) => ({
  youth: new mongoose.Types.ObjectId(),
  course: new mongoose.Types.ObjectId(),
  organisation: new mongoose.Types.ObjectId(),
  ...overrides
});

const assertInvalid = async (Model, data) => {
  try {
    await new Model(data).validate();
  } catch (validationError) {
    assert.ok(validationError instanceof mongoose.Error.ValidationError);
    return validationError;
  }

  assert.fail('Expected Mongoose validation to fail.');
};

test('legacy Course documents remain valid without curriculum', async () => {
  const course = new Course(makeCourse());

  await course.validate();
  assert.equal(course.curriculum, undefined);
});

test('draft Course documents allow incomplete metadata and visibility is constrained', async () => {
  const draft = new Course({
    organisation: new mongoose.Types.ObjectId(),
    status: 'draft'
  });
  await draft.validate();
  assert.equal(draft.title, undefined);
  assert.equal(draft.visibility, 'public');

  const invalidVisibility = new Course(makeCourse({ visibility: 'secret' }));
  await assert.rejects(
    invalidVisibility.validate(),
    (validationError) => validationError instanceof mongoose.Error.ValidationError
  );
});

test('Course accepts curriculum with generated stable identifiers and ordered lessons', async () => {
  const curriculum = makeCurriculum(2, 2);
  curriculum[0].lessons[0].videoUrl = 'https://videos.example.org/lesson.mp4';
  curriculum[0].lessons[0].resources = [{
    title: 'Worksheet',
    url: 'https://resources.example.org/worksheet.pdf'
  }];
  const course = new Course(makeCourse({ curriculum }));

  await course.validate();
  const sectionId = course.curriculum[0].id;
  const lessonId = course.curriculum[0].lessons[0].id;
  assert.match(sectionId, /^[a-f\d]{24}$/i);
  assert.match(lessonId, /^[a-f\d]{24}$/i);
  assert.equal(course.curriculum[1].order, 1);
  assert.equal(course.curriculum[0].lessons[1].order, 1);

  await course.validate();
  assert.equal(course.curriculum[0].id, sectionId);
  assert.equal(course.curriculum[0].lessons[0].id, lessonId);
});

test('Course rejects missing titles, malformed identifiers, and invalid ordering', async () => {
  const missingSectionTitle = makeCurriculum();
  delete missingSectionTitle[0].title;
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: missingSectionTitle }))).errors['curriculum.0.title']);

  const missingLessonTitle = makeCurriculum();
  delete missingLessonTitle[0].lessons[0].title;
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: missingLessonTitle }))).errors['curriculum.0.lessons.0.title']);

  const malformedSectionId = makeCurriculum();
  malformedSectionId[0].id = 'section-one';
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: malformedSectionId }))).errors['curriculum.0.id']);

  const invalidOrder = makeCurriculum();
  invalidOrder[0].lessons[0].order = 0.5;
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: invalidOrder }))).errors['curriculum.0.lessons.0.order']);
});

test('Course rejects duplicate lesson identifiers across different sections', async () => {
  const duplicateLessonId = new mongoose.Types.ObjectId().toString();
  const curriculum = makeCurriculum(2, 1);
  curriculum[0].lessons[0].id = duplicateLessonId;
  curriculum[1].lessons[0].id = duplicateLessonId;

  const validationError = await assertInvalid(Course, makeCourse({ curriculum }));
  assert.ok(validationError.errors.curriculum);
});

test('Course rejects non-HTTPS video and learning-resource URLs', async () => {
  const insecureVideo = makeCurriculum();
  insecureVideo[0].lessons[0].videoUrl = 'http://videos.example.org/lesson.mp4';
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: insecureVideo }))).errors['curriculum.0.lessons.0.videoUrl']);

  const insecureResource = makeCurriculum();
  insecureResource[0].lessons[0].resources = [{
    title: 'Worksheet',
    url: 'http://resources.example.org/worksheet.pdf'
  }];
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum: insecureResource }))).errors['curriculum.0.lessons.0.resources.0.url']);
});

test('Course supports expanded curriculum and resource counts within the serialized limit', async () => {
  const manySections = makeCurriculum(31, 0);
  const manyLessons = makeCurriculum(1, 51);
  const manyResources = makeCurriculum();
  manyResources[0].lessons[0].resources = Array.from({ length: 11 }, (_, index) => ({
    title: `Resource ${index + 1}`,
    url: `https://resources.example.org/${index + 1}`
  }));
  await new Course(makeCourse({ curriculum: manySections })).validate();
  await new Course(makeCourse({ curriculum: manyLessons })).validate();
  await new Course(makeCourse({ curriculum: manyResources })).validate();
});

test('Course still enforces the serialized curriculum size limit', async () => {
  const contentBlocks = Array.from({ length: 530 }, (_, order) => ({
    order,
    version: 1,
    type: 'text',
    content: {
      document: {
        type: 'doc',
        content: [{
          type: 'paragraph',
          content: [{ type: 'text', text: 'x'.repeat(20000) }]
        }]
      }
    }
  }));
  const curriculum = makeCurriculum();
  curriculum[0].lessons[0].contentBlocks = contentBlocks;
  assert.ok((await assertInvalid(Course, makeCourse({ curriculum }))).errors.curriculum);
});

test('legacy Application documents remain valid without learning progress', async () => {
  const application = new Application(makeApplication({
    status: 'accepted',
    completionStatus: 'completed'
  }));

  await application.validate();
  assert.equal(application.learningProgress, undefined);
  assert.equal(application.status, 'accepted');
  assert.equal(application.completionStatus, 'completed');
});

test('Application accepts lesson completion records without changing existing statuses', async () => {
  const lessonId = new mongoose.Types.ObjectId().toString();
  const completedAt = new Date('2026-03-01T12:00:00.000Z');
  const lastAccessedAt = new Date('2026-03-01T12:03:00.000Z');
  const updatedAt = new Date('2026-03-01T12:05:00.000Z');
  const application = new Application(makeApplication({
    status: 'accepted',
    completionStatus: 'enrolled',
    learningProgress: {
      completedLessons: [{ lessonId, completedAt }],
      currentLessonId: lessonId,
      lastAccessedAt,
      updatedAt
    }
  }));

  await application.validate();
  assert.equal(application.learningProgress.completedLessons[0].lessonId, lessonId);
  assert.equal(application.learningProgress.completedLessons[0].completedAt.toISOString(), completedAt.toISOString());
  assert.equal(application.learningProgress.currentLessonId, lessonId);
  assert.equal(application.learningProgress.lastAccessedAt.toISOString(), lastAccessedAt.toISOString());
  assert.equal(application.learningProgress.updatedAt.toISOString(), updatedAt.toISOString());
  assert.equal(application.status, 'accepted');
  assert.equal(application.completionStatus, 'enrolled');

  const progressWithDefaultTimestamp = new Application(makeApplication({
    learningProgress: { completedLessons: [] }
  }));
  await progressWithDefaultTimestamp.validate();
  assert.ok(progressWithDefaultTimestamp.learningProgress.updatedAt instanceof Date);
});

test('Application stores assessment submissions and grading results', async () => {
  const lessonId = new mongoose.Types.ObjectId().toString();
  const blockId = new mongoose.Types.ObjectId().toString();
  const questionId = new mongoose.Types.ObjectId().toString();
  const application = new Application(makeApplication({
    status: 'accepted',
    assessmentSubmissions: [{
      lessonId,
      blockId,
      answers: [{ questionId, answer: 'Option B' }],
      status: 'graded',
      score: 75,
      feedback: 'Good work.'
    }]
  }));

  await application.validate();
  assert.match(application.assessmentSubmissions[0].id, /^[a-f\d]{24}$/i);
  assert.equal(application.assessmentSubmissions[0].status, 'graded');
  assert.equal(application.assessmentSubmissions[0].score, 75);
});

test('Application rejects malformed or duplicate completed lesson identifiers', async () => {
  const duplicateId = new mongoose.Types.ObjectId().toString();
  const invalid = await assertInvalid(Application, makeApplication({
    learningProgress: {
      completedLessons: [
        { lessonId: duplicateId, completedAt: new Date() },
        { lessonId: duplicateId, completedAt: new Date() }
      ]
    }
  }));
  assert.ok(invalid.errors['learningProgress.completedLessons']);
});

test('Application retains existing status enums and unique youth/course index', () => {
  assert.deepEqual(Application.schema.path('status').enumValues, [
    'submitted',
    'under_review',
    'shortlisted',
    'accepted',
    'rejected',
    'withdrawn'
  ]);
  assert.deepEqual(Application.schema.path('completionStatus').enumValues, [
    'enrolled',
    'completed',
    'dropped_out',
    'not_attended'
  ]);

  const uniqueYouthCourseIndex = Application.schema.indexes().find(([fields, options]) => (
    fields.youth === 1 && fields.course === 1 && options.unique === true
  ));
  assert.ok(uniqueYouthCourseIndex);
});
