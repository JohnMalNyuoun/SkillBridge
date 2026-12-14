const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Course = require('../models/course');
const User = require('../models/Users');
const Organisation = require('../models/Organisation');
const { isCurriculumManager } = require('../middleware/isCurriculumManager');
const {
  getCurriculum,
  createSection,
  updateSection,
  deleteSection,
  createLesson,
  updateLesson,
  deleteLesson,
  reorderSections,
  reorderLessons,
  moveLessonToSection
} = require('../controllers/organisation/curriculum');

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

const makeCourse = ({ organisationId, assignedInstructor, curriculum }) => {
  const courseData = {
    _id: new mongoose.Types.ObjectId(),
    organisation: organisationId,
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
    assignedInstructor
  };
  if (curriculum !== undefined) courseData.curriculum = curriculum;
  const course = Course.hydrate(courseData);
  const saveState = { count: 0 };
  course.save = async (options) => {
    saveState.count += 1;
    saveState.options = options;
    return course;
  };
  return { course, saveState };
};

const makeCurriculum = (sectionCount = 1, lessonsPerSection = 1) => (
  Array.from({ length: sectionCount }, (_, sectionIndex) => ({
    id: new mongoose.Types.ObjectId().toString(),
    order: sectionIndex,
    title: `Section ${sectionIndex + 1}`,
    lessons: Array.from({ length: lessonsPerSection }, (_, lessonIndex) => ({
      id: new mongoose.Types.ObjectId().toString(),
      order: lessonIndex,
      title: `Lesson ${lessonIndex + 1}`
    }))
  }))
);

const withRequest = async ({
  actor,
  organisation,
  course,
  handler,
  params = {},
  body = {},
  progressIds = [],
  tokenRole
}, run) => {
  const originals = {
    applicationDistinct: Application.distinct,
    courseFindOne: Course.findOne,
    organisationFindById: Organisation.findById,
    userFindById: User.findById
  };
  const organisations = new Map(
    (Array.isArray(organisation) ? organisation : [organisation])
      .filter(Boolean)
      .map((item) => [String(item._id), item])
  );
  let courseFilter;
  let progressFilter;

  Organisation.findById = (id) => ({
    select: async () => organisations.get(String(id)) || null
  });
  User.findById = () => ({
    select: async () => actor || null
  });
  Course.findOne = async (filter) => {
    courseFilter = filter;
    if (
      !course
      || String(course._id) !== String(filter._id)
      || String(course.organisation) !== String(filter.organisation)
    ) {
      return null;
    }
    return course;
  };
  Application.distinct = async (_path, filter) => {
    progressFilter = filter;
    return progressIds;
  };

  const response = makeResponse();
  const request = {
    user: {
      id: actor?._id || (Array.isArray(organisation) ? organisation[0]?._id : organisation?._id),
      role: tokenRole || actor?.role || 'organisation'
    },
    params: {
      courseId: course?._id,
      ...params
    },
    body
  };
  let nextCalled = false;

  try {
    await isCurriculumManager(request, response, () => {
      nextCalled = true;
    });
    if (nextCalled && handler) await handler(request, response);
    await run({
      request,
      response,
      nextCalled,
      courseFilter,
      progressFilter
    });
  } finally {
    Application.distinct = originals.applicationDistinct;
    Course.findOne = originals.courseFindOne;
    Organisation.findById = originals.organisationFindById;
    User.findById = originals.userFindById;
  }
};

const makeActor = (role, organisationId, id = new mongoose.Types.ObjectId()) => ({
  _id: id,
  role,
  createdByOrg: organisationId,
  isActive: true,
  isSuspended: false
});

const makeOrganisation = (id) => ({
  _id: id,
  isActive: true,
  status: 'approved'
});

test('org_admin can manage curriculum only for a course owned by their organisation', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const { course, saveState } = makeCourse({ organisationId });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: getCurriculum
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.data, []);
    assert.equal(saveState.count, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createSection,
    body: { title: 'New section', description: 'Section description' }
  }, ({ response, request, courseFilter }) => {
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.success, true);
    assert.equal(request.organizationId.toString(), organisationId.toString());
    assert.equal(String(courseFilter.organisation), String(organisationId));
    assert.equal(course.curriculum.length, 1);
    assert.match(course.curriculum[0].id, /^[a-f\d]{24}$/i);
    assert.equal(course.title, 'Learning foundations');
    assert.equal(saveState.count, 1);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: getCurriculum
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data[0].id, course.curriculum[0].id);
    assert.equal(saveState.count, 1);
  });
});

test('assigned staff can manage curriculum for their course', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('staff', organisationId);
  const sectionId = new mongoose.Types.ObjectId().toString();
  const { course, saveState } = makeCourse({
    organisationId,
    assignedInstructor: actor._id,
    curriculum: [{
      id: sectionId,
      order: 0,
      title: 'Section',
      lessons: []
    }]
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createLesson,
    params: { sectionId },
    body: {
      title: 'First lesson',
      videoUrl: 'https://videos.example.org/first.mp4',
      contentBlocks: [{
        order: 0,
        version: 1,
        type: 'text',
        content: {
          document: {
            type: 'doc',
            content: [{
              type: 'paragraph',
              content: [{ type: 'text', text: 'Read this lesson.' }]
            }]
          }
        }
      }]
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 201, JSON.stringify(response.body));
    assert.equal(response.body.data.id, course.curriculum[0].lessons[0].id);
    assert.match(course.curriculum[0].lessons[0].contentBlocks[0].id, /^[a-f\d]{24}$/i);
    assert.equal(saveState.count, 1);
  });

  const lessonId = course.curriculum[0].lessons[0].id;
  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateLesson,
    params: { sectionId, lessonId },
    body: { title: 'Updated lesson' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(course.curriculum[0].lessons[0].title, 'Updated lesson');
    assert.equal(
      course.curriculum[0].lessons[0].contentBlocks[0].content.document.content[0].content[0].text,
      'Read this lesson.'
    );
    assert.equal(saveState.count, 2);
  });
});

test('staff assigned to another course are denied', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('staff', organisationId);
  const { course, saveState } = makeCourse({
    organisationId,
    assignedInstructor: new mongoose.Types.ObjectId()
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: getCurriculum
  }, ({ response }) => {
    assert.equal(response.statusCode, 403);
    assert.equal(saveState.count, 0);
  });
});

test('staff from another organisation cannot access the course', async () => {
  const courseOrganisationId = new mongoose.Types.ObjectId();
  const actorOrganisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('staff', actorOrganisationId);
  const { course, saveState } = makeCourse({
    organisationId: courseOrganisationId,
    assignedInstructor: actor._id
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(actorOrganisationId),
    course,
    handler: getCurriculum
  }, ({ response, courseFilter }) => {
    assert.equal(response.statusCode, 404);
    assert.equal(String(courseFilter.organisation), String(actorOrganisationId));
    assert.equal(saveState.count, 0);
  });
});

test('youth, trainee, and platform admin accounts receive no curriculum-management access', async (t) => {
  const organisationId = new mongoose.Types.ObjectId();
  const { course } = makeCourse({ organisationId });

  for (const role of ['youth', 'trainee', 'admin']) {
    await t.test(role, async () => {
      const actor = makeActor(role, organisationId);
      await withRequest({
        actor,
        organisation: makeOrganisation(organisationId),
        course,
        handler: createSection
      }, ({ response, nextCalled }) => {
        assert.equal(response.statusCode, 403);
        assert.equal(nextCalled, false);
      });
    });
  }
});

test('organisation administrators cannot manage another organisation course', async () => {
  const ownerOrganisationId = new mongoose.Types.ObjectId();
  const otherOrganisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', otherOrganisationId);
  const { course, saveState } = makeCourse({ organisationId: ownerOrganisationId });

  await withRequest({
    actor,
    organisation: makeOrganisation(otherOrganisationId),
    course,
    handler: createSection,
    body: { title: 'Unauthorised section' }
  }, ({ response, courseFilter }) => {
    assert.equal(response.statusCode, 404);
    assert.equal(String(courseFilter.organisation), String(otherOrganisationId));
    assert.equal(saveState.count, 0);
  });
});

test('invalid section updates leave the original curriculum unchanged', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const curriculum = makeCurriculum(2, 2);
  const { course, saveState } = makeCourse({ organisationId, curriculum });
  const sectionId = course.curriculum[0].id;
  const originalTitle = course.curriculum[0].title;
  const originalCurriculum = course.curriculum.map((section) => (
    section.toObject({ depopulate: true })
  ));

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateSection,
    params: { sectionId },
    body: { title: 'T'.repeat(161) }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(saveState.count, 0);
    assert.equal(course.curriculum[0].title, originalTitle);
    assert.deepEqual(
      course.curriculum.map((section) => section.toObject({ depopulate: true })),
      originalCurriculum
    );
  });
});

test('client-supplied ownership and curriculum IDs are rejected', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const { course, saveState } = makeCourse({ organisationId });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createSection,
    body: {
      title: 'Client-owned section',
      organisation: new mongoose.Types.ObjectId().toString(),
      assignedInstructor: new mongoose.Types.ObjectId().toString()
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(course.curriculum, undefined);
    assert.equal(saveState.count, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createSection,
    body: {
      id: new mongoose.Types.ObjectId().toString(),
      title: 'Client-assigned ID'
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(saveState.count, 0);
  });
});

test('legacy organisation accounts retain owner-only curriculum management', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const organisation = makeOrganisation(organisationId);
  const { course, saveState } = makeCourse({ organisationId });

  await withRequest({
    organisation,
    course,
    handler: createSection,
    body: { title: 'Legacy organisation section' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 201);
    assert.equal(saveState.count, 1);
  });
});

test('curriculum CRUD preserves IDs and supports section and lesson reordering', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const curriculum = makeCurriculum(2, 2);
  const { course, saveState } = makeCourse({ organisationId, curriculum });
  const firstSectionId = course.curriculum[0].id;
  const secondSectionId = course.curriculum[1].id;
  const firstLessonId = course.curriculum[0].lessons[0].id;
  const secondLessonId = course.curriculum[0].lessons[1].id;

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateSection,
    params: { sectionId: firstSectionId },
    body: { title: 'Renamed section' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.id, firstSectionId);
    assert.equal(course.curriculum[0].lessons[0].id, firstLessonId);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateLesson,
    params: { sectionId: firstSectionId, lessonId: firstLessonId },
    body: { title: 'Renamed lesson' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.id, firstLessonId);
    assert.equal(response.body.data.order, 0);
  });

  const originalTitle = course.curriculum[0].lessons[0].title;
  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateLesson,
    params: { sectionId: firstSectionId, lessonId: firstLessonId },
    body: { title: 'T'.repeat(161) }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(course.curriculum[0].lessons.find((item) => item.id === firstLessonId).title, originalTitle);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: reorderLessons,
    params: { sectionId: firstSectionId },
    body: { lessonIds: [secondLessonId, firstLessonId] }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(course.curriculum[0].lessons[0].id, secondLessonId);
    assert.equal(course.curriculum[0].lessons[0].order, 0);
    assert.equal(course.curriculum[0].lessons[1].id, firstLessonId);
    assert.equal(course.curriculum[0].lessons[1].order, 1);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: reorderSections,
    body: { sectionIds: [secondSectionId, firstSectionId] }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(course.curriculum[0].id, secondSectionId);
    assert.equal(course.curriculum[0].order, 0);
    assert.equal(course.curriculum[1].id, firstSectionId);
    assert.equal(course.curriculum[1].order, 1);
  });

  assert.equal(saveState.count, 4);
});

test('assignment curriculum items persist as ordered module items and can move between modules', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const { course, saveState } = makeCourse({
    organisationId,
    curriculum: makeCurriculum(2, 1)
  });
  const source = course.curriculum[0];
  const destination = course.curriculum[1];
  const itemId = source.lessons[0].id;

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateLesson,
    params: { sectionId: source.id, lessonId: itemId },
    body: {
      itemType: 'assignment',
      title: 'Community Health Analysis',
      contentBlocks: [{
        type: 'text',
        order: 0,
        version: 1,
        content: {
          document: {
            type: 'doc',
            content: [{
              type: 'customTextNode',
              content: [{
                type: 'text',
                text: 'Draft notes',
                marks: [{ type: 'customMark', attrs: { style: 'font-weight: bold' } }]
              }]
            }]
          }
        }
      }, {
        type: 'assessment',
        order: 1,
        version: 1,
        content: {
          kind: 'assignment',
          title: 'Community Health Analysis',
          instructions: 'Assess a local health challenge.',
          questions: [{ type: 'practical_assignment', prompt: 'Written response' }]
        }
      }]
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.itemType, 'assignment');
    assert.ok(response.body.data.contentBlocks[0].id);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: moveLessonToSection,
    params: { lessonId: itemId },
    body: { sectionId: destination.id, order: 0 }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.id, itemId);
    assert.equal(course.curriculum[0].lessons.length, 0);
    assert.equal(course.curriculum[1].lessons[0].id, itemId);
    assert.equal(course.curriculum[1].lessons[0].itemType, 'assignment');
    assert.equal(course.curriculum[1].lessons[0].order, 0);
  });

  assert.equal(saveState.count, 2);
});

test('curriculum create, delete, and missing-item handling use schema validation', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const sectionId = new mongoose.Types.ObjectId().toString();
  const curriculum = [{
    id: sectionId,
    order: 0,
    title: 'Section',
    lessons: []
  }];
  const { course, saveState } = makeCourse({ organisationId, curriculum });
  const originalCurriculum = course.curriculum.map((section) => (
    section.toObject({ depopulate: true })
  ));

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createLesson,
    params: { sectionId },
    body: {
      title: 'New lesson',
      videoUrl: 'http://insecure.example.org/video.mp4'
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(saveState.count, 0);
    assert.equal(course.curriculum[0].lessons.length, 0);
    assert.deepEqual(
      course.curriculum.map((section) => section.toObject({ depopulate: true })),
      originalCurriculum
    );
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createLesson,
    params: { sectionId },
    body: {
      title: 'Quiz with an invalid question',
      contentBlocks: [{
        type: 'assessment',
        order: 0,
        version: 1,
        content: {
          kind: 'quiz',
          questions: [{
            type: 'multiple_choice',
            prompt: '',
            options: ['', ''],
            correctAnswer: ''
          }]
        }
      }]
    }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /Content block 1 \(assessment\)/);
    assert.equal(saveState.count, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createLesson,
    params: { sectionId },
    body: { title: 'Valid lesson' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 201);
    assert.match(response.body.data.id, /^[a-f\d]{24}$/i);
    assert.equal(saveState.count, 1);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateLesson,
    params: {
      sectionId,
      lessonId: 'bbbbbbbbbbbbbbbbbbbbbbbb'
    },
    body: { title: 'Missing lesson' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 404);
    assert.equal(saveState.count, 1);
  });

  const lessonId = course.curriculum[0].lessons[0].id;
  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: deleteLesson,
    params: { sectionId, lessonId }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(course.curriculum[0].lessons.length, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: deleteSection,
    params: { sectionId }
  }, ({ response }) => {
    assert.equal(response.statusCode, 200);
    assert.equal(course.curriculum.length, 0);
  });
});

test('missing courses and invalid curriculum item IDs are handled safely', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const { course, saveState } = makeCourse({ organisationId });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course: null,
    handler: getCurriculum,
    params: { courseId: new mongoose.Types.ObjectId().toString() }
  }, ({ response }) => {
    assert.equal(response.statusCode, 404);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateSection,
    params: { sectionId: 'not-an-object-id' },
    body: { title: 'Invalid target' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 400);
    assert.equal(saveState.count, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: updateSection,
    params: { sectionId: new mongoose.Types.ObjectId().toString() },
    body: { title: 'Missing section' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 404);
    assert.equal(saveState.count, 0);
  });
});

test('curriculum supports more than the legacy section and lesson counts', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const curriculum = makeCurriculum(30, 0);
  const { course, saveState } = makeCourse({ organisationId, curriculum });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createSection,
    body: { title: 'Over the limit' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 201);
    assert.equal(saveState.count, 1);
    assert.equal(course.curriculum.length, 31);
  });

  const lessonSectionId = new mongoose.Types.ObjectId().toString();
  const courseAtLessonLimit = makeCourse({
    organisationId,
    curriculum: [{
      id: lessonSectionId,
      order: 0,
      title: 'Full section',
      lessons: Array.from({ length: 50 }, (_, order) => ({
        id: new mongoose.Types.ObjectId().toString(),
        order,
        title: `Lesson ${order + 1}`
      }))
    }]
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course: courseAtLessonLimit.course,
    handler: createLesson,
    params: { sectionId: lessonSectionId },
    body: { title: 'Over the lesson limit' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 201);
    assert.equal(courseAtLessonLimit.saveState.count, 1);
    assert.equal(courseAtLessonLimit.course.curriculum[0].lessons.length, 51);
  });
});

test('deletion conflicts preserve learner progress and clearly return conflict', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const curriculum = makeCurriculum(1, 2);
  const { course, saveState } = makeCourse({ organisationId, curriculum });
  const sectionId = course.curriculum[0].id;
  const protectedLessonId = course.curriculum[0].lessons[0].id;
  const originalLessonCount = course.curriculum[0].lessons.length;

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: deleteLesson,
    params: { sectionId, lessonId: protectedLessonId },
    progressIds: [protectedLessonId]
  }, ({ response, progressFilter }) => {
    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /learner progress exists/);
    assert.deepEqual(progressFilter.course, course._id);
    assert.deepEqual(
      progressFilter['learningProgress.completedLessons.lessonId'].$in,
      [protectedLessonId]
    );
    assert.equal(course.curriculum[0].lessons.length, originalLessonCount);
    assert.equal(saveState.count, 0);
  });

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: deleteSection,
    params: { sectionId },
    progressIds: [protectedLessonId]
  }, ({ response }) => {
    assert.equal(response.statusCode, 409);
    assert.equal(course.curriculum.length, 1);
    assert.equal(saveState.count, 0);
  });
});

test('a failed database save restores the loaded Course curriculum', async () => {
  const organisationId = new mongoose.Types.ObjectId();
  const actor = makeActor('org_admin', organisationId);
  const { course } = makeCourse({ organisationId });
  course.save = async () => {
    throw new Error('Simulated database save failure.');
  };

  await withRequest({
    actor,
    organisation: makeOrganisation(organisationId),
    course,
    handler: createSection,
    body: { title: 'Unsaved section' }
  }, ({ response }) => {
    assert.equal(response.statusCode, 500);
    assert.equal(course.curriculum, undefined);
  });
});
