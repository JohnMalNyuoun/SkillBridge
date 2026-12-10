const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPublicationReadiness } = require('../controllers/organisation/courses');

const futureDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

test('publication readiness accepts a complete hybrid course curriculum', () => {
  const start = futureDate(20);
  const readiness = buildPublicationReadiness({
    title: 'Digital Skills',
    description: 'Learn practical digital skills for work.',
    category: 'technology',
    targetAudience: 'both',
    location: 'Kakuma',
    deliveryMode: 'hybrid',
    startDate: start,
    endDate: futureDate(40),
    applicationDeadline: futureDate(10),
    totalSlots: 25,
    applicationQuestions: [{ question: 'Why do you want to join?' }],
    status: 'draft',
    curriculum: [{
      id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
      order: 0,
      title: 'Introduction',
      description: 'Course introduction',
      lessons: [{
        id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
        order: 0,
        title: 'Getting started',
        description: 'Prepare for the course.',
        videoUrl: 'https://example.org/video',
        resources: []
      }]
    }]
  });

  assert.equal(readiness.ready, true);
  assert.equal(readiness.curriculumSummary.sections, 1);
  assert.equal(readiness.curriculumSummary.lessons, 1);
});

test('publication readiness rejects missing curriculum and invalid dates', () => {
  const readiness = buildPublicationReadiness({
    title: '',
    description: '',
    category: '',
    targetAudience: '',
    location: '',
    deliveryMode: 'in_person',
    startDate: futureDate(10),
    endDate: futureDate(5),
    applicationDeadline: futureDate(15),
    totalSlots: 0,
    applicationQuestions: [],
    status: 'draft',
    curriculum: []
  });

  assert.equal(readiness.ready, false);
  assert.ok(readiness.issues.some((issue) => issue.section === 'Curriculum'));
  assert.ok(readiness.issues.some((issue) => issue.section === 'Schedule'));
});

test('publication readiness accepts written-only online lesson content', () => {
  const readiness = buildPublicationReadiness({
    title: 'Online Course',
    description: 'An online learning programme.',
    category: 'education',
    targetAudience: 'both',
    location: 'Online',
    deliveryMode: 'online',
    startDate: futureDate(20),
    endDate: futureDate(40),
    applicationDeadline: futureDate(10),
    totalSlots: 20,
    applicationQuestions: [{ question: 'Your experience?' }],
    status: 'draft',
    curriculum: [{
      id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
      order: 0,
      title: 'Core module',
      description: 'Core learning',
      lessons: [{
        id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
        order: 0,
        title: 'Lesson one',
        videoUrl: '',
        resources: [],
        contentBlocks: [{
          type: 'text',
          content: {
            document: {
              type: 'doc',
              content: [{
                type: 'paragraph',
                content: [{ type: 'text', text: 'Read the lesson notes.' }]
              }]
            }
          }
        }]
      }]
    }]
  });

  assert.equal(readiness.ready, true);
});
