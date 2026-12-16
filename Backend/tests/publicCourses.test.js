const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const publicCoursesRoute = require('../routes/publicCourses');
const {
  buildPublicCourse,
  buildPublicCourseSummary,
  normalizePagination
} = publicCoursesRoute;

test('public course pagination is bounded and defaults safely', () => {
  assert.equal(normalizePagination(undefined, 1, 1000), 1);
  assert.equal(normalizePagination('20', 1, 1000), 20);
  assert.equal(normalizePagination('5000', 1, 1000), 1000);
  assert.equal(normalizePagination('-4', 12, 50), 12);
});

test('public course projection excludes private application and learning content', () => {
  const course = {
    _id: new mongoose.Types.ObjectId(),
    title: 'Digital Skills',
    description: 'Learn practical tools.',
    category: 'technology',
    targetAudience: 'both',
    gender: 'both',
    location: 'Kakuma',
    deliveryMode: 'hybrid',
    startDate: new Date('2027-01-10T00:00:00.000Z'),
    endDate: new Date('2027-02-10T00:00:00.000Z'),
    applicationDeadline: new Date('2027-01-01T00:00:00.000Z'),
    totalSlots: 20,
    filledSlots: 3,
    createdAt: new Date('2026-10-10T00:00:00.000Z'),
    reviewSummary: { average: 4.8, reviewCount: 120 },
    googleFormLink: 'https://example.org/application',
    coverImage: '/api/images/64b000000000000000000001',
    organisation: {
      _id: new mongoose.Types.ObjectId(),
      name: 'Community Organisation',
      type: 'CBO',
      location: 'Kakuma',
      logo: '/api/images/64b000000000000000000002'
    },
    applicationQuestions: [{
      question: 'Why do you want to join?',
      fieldType: 'textarea',
      isRequired: true,
      options: [],
      privateAnswerData: 'must not leak'
    }],
    curriculum: [{
      id: new mongoose.Types.ObjectId().toString(),
      order: 0,
      title: 'Introduction',
      description: 'Public curriculum description',
      lessons: [{
        id: new mongoose.Types.ObjectId().toString(),
        order: 0,
        title: 'Getting started',
        description: 'Public lesson description',
        videoUrl: 'https://private.example.org/video',
        resources: [{ title: 'Private resource', url: 'https://private.example.org/file' }]
      }]
    }]
  };

  const publicCourse = buildPublicCourse(course);

  assert.equal(publicCourse.applicationQuestions[0].question, 'Why do you want to join?');
  assert.equal(publicCourse.applicationQuestions[0].fieldType, 'textarea');
  assert.equal(publicCourse.applicationQuestions[0].privateAnswerData, undefined);
  assert.equal(publicCourse.curriculum[0].lessons[0].videoUrl, undefined);
  assert.equal(publicCourse.curriculum[0].lessons[0].resources, undefined);
  assert.equal(publicCourse.curriculum[0].lessons[0].title, 'Getting started');
  assert.equal(publicCourse.organisation.name, 'Community Organisation');
  assert.equal(publicCourse.createdAt.toISOString(), '2026-10-10T00:00:00.000Z');
  assert.equal(publicCourse.reviewSummary, undefined);
});

test('public catalogue summary omits curriculum, application fields, and internal course data', () => {
  const summary = buildPublicCourseSummary({
    _id: new mongoose.Types.ObjectId(),
    title: 'Digital Skills',
    description: 'Learn practical tools.',
    category: 'technology',
    location: 'Kakuma',
    deliveryMode: 'online',
    applicationDeadline: new Date('2027-01-01T00:00:00.000Z'),
    totalSlots: 20,
    filledSlots: 3,
    createdAt: new Date('2026-10-10T00:00:00.000Z'),
    coverImage: '/api/images/cover',
    estimatedDuration: { value: 8, unit: 'weeks' },
    difficultyLevel: 'beginner',
    instructorInformation: { name: 'Course Instructor' },
    organisation: { name: 'Community Organisation', email: 'private@example.org' },
    applicationQuestions: [{ question: 'Private question' }],
    curriculum: [{ title: 'Full curriculum' }],
    internalAdminNotes: 'Private notes'
  });

  assert.equal(summary.title, 'Digital Skills');
  assert.equal(summary.organisation.name, 'Community Organisation');
  assert.equal('curriculum' in summary, false);
  assert.equal('applicationQuestions' in summary, false);
  assert.equal('internalAdminNotes' in summary, false);
  assert.equal('email' in summary.organisation, false);
});
