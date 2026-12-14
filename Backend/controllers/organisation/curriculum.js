const mongoose = require('mongoose');
const Application = require('../../models/Application');
const Course = require('../../models/course');
const { success, error } = require('../../utils/apiResponse');
const { isSafeHttpsUrl } = require('../../utils/safeUrl');
const { validateContentBlocks } = require('../../utils/courseContentBlocks');

const managerRoles = new Set(['organisation', 'org_admin', 'staff']);

const hasOnlyKeys = (body, allowedKeys) => (
  body
  && typeof body === 'object'
  && !Array.isArray(body)
  && Object.keys(body).every((key) => allowedKeys.includes(key))
);

const validateSectionBody = (body, creating) => {
  if (!hasOnlyKeys(body, ['title', 'description'])) {
    return 'Provide only title and description.';
  }
  if (creating && typeof body.title !== 'string') {
    return 'A section title is required.';
  }
  if (!creating && Object.keys(body).length === 0) {
    return 'Provide at least one section field to update.';
  }
  if (body.title !== undefined && typeof body.title !== 'string') {
    return 'Section title must be a string.';
  }
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
    return 'Section description must be a string.';
  }
  return null;
};

const curriculumItemTypes = new Set(['lesson', 'assignment', 'quiz', 'reading', 'video', 'resource']);

const validateLessonBody = (body, creating) => {
  if (!hasOnlyKeys(body, ['title', 'description', 'videoUrl', 'resources', 'contentBlocks', 'itemType'])) {
    return 'Provide only title, description, videoUrl, resources, contentBlocks, and itemType.';
  }
  if (creating && typeof body.title !== 'string') {
    return 'A lesson title is required.';
  }
  if (!creating && Object.keys(body).length === 0) {
    return 'Provide at least one lesson field to update.';
  }
  if (body.title !== undefined && typeof body.title !== 'string') {
    return 'Lesson title must be a string.';
  }
  if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
    return 'Lesson description must be a string.';
  }
  if (body.itemType !== undefined && !curriculumItemTypes.has(body.itemType)) {
    return 'Unsupported curriculum item type.';
  }
  if (body.videoUrl !== undefined && body.videoUrl !== null && typeof body.videoUrl !== 'string') {
    return 'Video URL must be a string.';
  }
  if (
    body.videoUrl !== undefined
    && body.videoUrl !== null
    && body.videoUrl !== ''
    && !isSafeHttpsUrl(body.videoUrl)
  ) {
    return 'Video URLs must use HTTPS and cannot include credentials.';
  }
  if (body.resources !== undefined && (
    !Array.isArray(body.resources)
    || body.resources.some((resource) => (
      !hasOnlyKeys(resource, ['title', 'url'])
      || typeof resource.title !== 'string'
      || typeof resource.url !== 'string'
      || (resource.url && !isSafeHttpsUrl(resource.url))
    ))
  )) {
    return 'Resources must contain only string title and URL values.';
  }
  if (body.contentBlocks !== undefined && !validateContentBlocks(body.contentBlocks)) {
    if (Array.isArray(body.contentBlocks)) {
      const invalidIndex = body.contentBlocks.findIndex((block) => !validateContentBlocks([block]));
      if (invalidIndex !== -1) {
        const blockType = typeof body.contentBlocks[invalidIndex]?.type === 'string'
          ? body.contentBlocks[invalidIndex].type
          : 'unknown';
        return `Content block ${invalidIndex + 1} (${blockType}) has an unsupported type or invalid content.`;
      }
    }
    return 'Content blocks must have unique identifiers and order positions.';
  }
  return null;
};

const normalizeContentBlocks = (blocks, preserveIds = true) => blocks.map((block, order) => ({
  ...block,
  id: preserveIds && block.id ? block.id : new mongoose.Types.ObjectId().toString(),
  order,
  version: 1,
  content: block.type === 'assessment'
    ? {
      ...block.content,
      questions: (block.content.questions || []).map((question) => ({
        ...question,
        id: preserveIds && question.id ? question.id : new mongoose.Types.ObjectId().toString()
      }))
    }
    : block.content
}));

const nextOrder = (items) => items.reduce(
  (highest, item) => Math.max(highest, Number.isInteger(item.order) ? item.order : -1),
  -1
) + 1;

const sendOperationError = (res, err) => {
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    return error(res, 400, err.message);
  }
  console.error('Curriculum operation failed:', err);
  return error(res, 500, 'Unable to manage course curriculum.');
};

const loadAuthorizedCourse = async (req, res) => {
  const actor = req.curriculumActor;
  if (!actor || !req.organizationId || !managerRoles.has(actor.role)) {
    error(res, 403, 'Access denied. Organisation curriculum managers only.');
    return null;
  }

  if (!mongoose.isObjectIdOrHexString(req.params.courseId)) {
    error(res, 400, 'Invalid course ID.');
    return null;
  }

  const course = await Course.findOne({
    _id: req.params.courseId,
    organisation: req.organizationId
  });
  if (!course) {
    error(res, 404, 'Course not found.');
    return null;
  }

  if (
    actor.role === 'staff'
    && String(course.assignedInstructor?._id || course.assignedInstructor) !== String(actor._id)
  ) {
    error(res, 403, 'Staff may manage curriculum only for courses assigned to them.');
    return null;
  }

  return course;
};

const loadSection = (course, sectionId, res) => {
  if (!mongoose.isObjectIdOrHexString(sectionId)) {
    error(res, 400, 'Invalid section ID.');
    return null;
  }
  const section = (course.curriculum || []).find((item) => item.id === sectionId);
  if (!section) {
    error(res, 404, 'Curriculum section not found.');
    return null;
  }
  return section;
};

const loadLesson = (section, lessonId, res) => {
  if (!mongoose.isObjectIdOrHexString(lessonId)) {
    error(res, 400, 'Invalid lesson ID.');
    return null;
  }
  const lesson = section.lessons.find((item) => item.id === lessonId);
  if (!lesson) {
    error(res, 404, 'Curriculum lesson not found.');
    return null;
  }
  return lesson;
};

const applyCurriculumSnapshot = (course, snapshot) => {
  const existingSections = Array.isArray(course.curriculum)
    ? Array.from(course.curriculum)
    : [];
  const existingSectionsById = new Map(
    existingSections.map((section) => [section.id, section])
  );
  const nextSections = snapshot.map((sectionData) => {
    const section = existingSectionsById.get(sectionData.id);
    if (!section) return sectionData;

    section.title = sectionData.title;
    section.description = sectionData.description;
    section.order = sectionData.order;

    const existingLessons = Array.isArray(section.lessons)
      ? Array.from(section.lessons)
      : [];
    const existingLessonsById = new Map(
      existingLessons.map((lesson) => [lesson.id, lesson])
    );
    const nextLessons = sectionData.lessons.map((lessonData) => {
      const lesson = existingLessonsById.get(lessonData.id);
      if (!lesson) return lessonData;

      lesson.order = lessonData.order;
      lesson.title = lessonData.title;
      lesson.itemType = lessonData.itemType || 'lesson';
      lesson.description = lessonData.description;
      lesson.videoUrl = lessonData.videoUrl;
      lesson.resources = lessonData.resources;
      lesson.contentBlocks = lessonData.contentBlocks;
      return lesson;
    });

    if (!section.lessons) section.lessons = [];
    section.lessons.splice(0, section.lessons.length, ...nextLessons);
    return section;
  });

  if (!course.curriculum) course.curriculum = [];
  course.curriculum.splice(0, course.curriculum.length, ...nextSections);
  course.markModified('curriculum');
};

const persistCurriculum = async (course, res, mutateCandidate, message, statusCode = 200) => {
  const originalCurriculum = Array.isArray(course.curriculum)
    ? course.curriculum.map((section) => section.toObject({ depopulate: true }))
    : course.curriculum;
  const candidateData = course.toObject({ depopulate: true });
  candidateData.curriculum = Array.isArray(originalCurriculum) ? originalCurriculum : [];
  const candidateCourse = new Course(candidateData);

  const data = mutateCandidate(candidateCourse);
  candidateCourse.markModified('curriculum');
  const assetPrefix = `course-media/${candidateCourse.organisation}/${candidateCourse._id}/assets/`;
  const hasForeignAsset = (candidateCourse.curriculum || []).some((section) => (
    (section.lessons || []).some((lesson) => (
      (lesson.contentBlocks || []).some((block) => (
        block.content?.assetKey
        && !block.content.assetKey.startsWith(assetPrefix)
      ))
    ))
  ));
  if (hasForeignAsset) {
    return error(res, 400, 'Media assets must belong to this course.');
  }
  await candidateCourse.validate('curriculum');
  const candidateCurriculum = candidateCourse.curriculum.map(
    (section) => section.toObject({ depopulate: true })
  );

  try {
    applyCurriculumSnapshot(course, candidateCurriculum);
    await course.save({ validateModifiedOnly: true });
  } catch (err) {
    if (originalCurriculum === undefined || originalCurriculum === null) {
      course.curriculum = originalCurriculum;
      course.markModified('curriculum');
    } else {
      applyCurriculumSnapshot(course, originalCurriculum);
    }
    throw err;
  }

  return success(res, statusCode, message, data);
};

const withAuthorizedCourse = (handler, editable = false) => async (req, res) => {
  try {
    const course = await loadAuthorizedCourse(req, res);
    if (!course) return;

    if (editable && course.status === 'published') {
      return error(res, 400, 'Cannot edit a published course. Close it first.');
    }

    return await handler(req, res, course);
  } catch (err) {
    return sendOperationError(res, err);
  }
};

const getCurriculum = withAuthorizedCourse(async (req, res, course) => (
  success(res, 200, 'Course curriculum fetched.', course.curriculum || [])
));

const createSection = withAuthorizedCourse(async (req, res, course) => {
  const bodyError = validateSectionBody(req.body, true);
  if (bodyError) return error(res, 400, bodyError);

  return persistCurriculum(course, res, (candidateCourse) => {
    if (!candidateCourse.curriculum) candidateCourse.curriculum = [];
    candidateCourse.curriculum.push({
      title: req.body.title,
      description: req.body.description,
      order: nextOrder(candidateCourse.curriculum),
      lessons: []
    });
    return candidateCourse.curriculum[candidateCourse.curriculum.length - 1];
  }, 'Curriculum section created.', 201);
}, true);

const updateSection = withAuthorizedCourse(async (req, res, course) => {
  const bodyError = validateSectionBody(req.body, false);
  if (bodyError) return error(res, 400, bodyError);

  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;
  return persistCurriculum(course, res, (candidateCourse) => {
    const candidateSection = candidateCourse.curriculum.find((item) => item.id === section.id);
    if (req.body.title !== undefined) candidateSection.title = req.body.title;
    if (req.body.description !== undefined) candidateSection.description = req.body.description;
    return candidateSection;
  }, 'Curriculum section updated.');
}, true);

const findProgressConflicts = (course, lessonIds) => {
  if (lessonIds.length === 0) return Promise.resolve([]);
  return Application.distinct(
    'learningProgress.completedLessons.lessonId',
    {
      course: course._id,
      'learningProgress.completedLessons.lessonId': { $in: lessonIds }
    }
  );
};

const progressConflict = (res, lessonIds) => (
  error(
    res,
    409,
    `Cannot delete curriculum items while learner progress exists for ${lessonIds.length} lesson(s).`
  )
);

const deleteSection = withAuthorizedCourse(async (req, res, course) => {
  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;

  const sectionIndex = course.curriculum.findIndex((item) => item.id === section.id);
  const lessonIds = section.lessons.map((lesson) => lesson.id);
  const progressedLessonIds = await findProgressConflicts(course, lessonIds);
  if (progressedLessonIds.length > 0) {
    return progressConflict(res, progressedLessonIds);
  }

  return persistCurriculum(course, res, (candidateCourse) => {
    candidateCourse.curriculum.splice(sectionIndex, 1);
    return candidateCourse.curriculum;
  }, 'Curriculum section deleted.');
}, true);

const createLesson = withAuthorizedCourse(async (req, res, course) => {
  const bodyError = validateLessonBody(req.body, true);
  if (bodyError) return error(res, 400, bodyError);

  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;
  return persistCurriculum(course, res, (candidateCourse) => {
    const candidateSection = candidateCourse.curriculum.find((item) => item.id === section.id);
    const lessonData = {
      ...req.body,
      ...(req.body.contentBlocks === undefined
        ? {}
        : { contentBlocks: normalizeContentBlocks(req.body.contentBlocks, false) }),
      order: nextOrder(candidateSection.lessons)
    };
    candidateSection.lessons.push(lessonData);
    return candidateSection.lessons[candidateSection.lessons.length - 1];
  }, 'Curriculum lesson created.', 201);
}, true);

const updateLesson = withAuthorizedCourse(async (req, res, course) => {
  const bodyError = validateLessonBody(req.body, false);
  if (bodyError) return error(res, 400, bodyError);

  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;
  const lesson = loadLesson(section, req.params.lessonId, res);
  if (!lesson) return;

  return persistCurriculum(course, res, (candidateCourse) => {
    const candidateSection = candidateCourse.curriculum.find((item) => item.id === section.id);
    const candidateLesson = candidateSection.lessons.find((item) => item.id === lesson.id);
    Object.keys(req.body).forEach((key) => {
      candidateLesson[key] = key === 'contentBlocks'
        ? normalizeContentBlocks(req.body[key])
        : req.body[key];
    });
    return candidateLesson;
  }, 'Curriculum lesson updated.');
}, true);

const deleteLesson = withAuthorizedCourse(async (req, res, course) => {
  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;
  const lesson = loadLesson(section, req.params.lessonId, res);
  if (!lesson) return;

  const progressedLessonIds = await findProgressConflicts(course, [lesson.id]);
  if (progressedLessonIds.length > 0) {
    return progressConflict(res, progressedLessonIds);
  }

  const lessonIndex = section.lessons.findIndex((item) => item.id === lesson.id);
  return persistCurriculum(course, res, (candidateCourse) => {
    const candidateSection = candidateCourse.curriculum.find((item) => item.id === section.id);
    candidateSection.lessons.splice(lessonIndex, 1);
    return candidateSection.lessons;
  }, 'Curriculum lesson deleted.');
}, true);

const validateReorderIds = (ids, currentItems, itemName) => {
  if (
    !Array.isArray(ids)
    || !ids.every((id) => typeof id === 'string' && mongoose.isObjectIdOrHexString(id))
  ) {
    return `${itemName} IDs must be an array of valid identifiers.`;
  }

  const currentIds = currentItems.map((item) => item.id);
  const requestedIds = new Set(ids);
  if (
    ids.length !== currentIds.length
    || requestedIds.size !== ids.length
    || ids.some((id) => !currentIds.includes(id))
  ) {
    return `Provide every existing ${itemName} ID exactly once.`;
  }

  return null;
};

const reorderSections = withAuthorizedCourse(async (req, res, course) => {
  if (!hasOnlyKeys(req.body, ['sectionIds']) || !Object.hasOwn(req.body, 'sectionIds')) {
    return error(res, 400, 'Provide only sectionIds.');
  }
  const sections = course.curriculum || [];
  const bodyError = validateReorderIds(req.body.sectionIds, sections, 'section');
  if (bodyError) return error(res, 400, bodyError);

  return persistCurriculum(course, res, (candidateCourse) => {
    const sectionById = new Map(
      candidateCourse.curriculum.map((section) => [section.id, section])
    );
    candidateCourse.curriculum = req.body.sectionIds.map((id, order) => {
      const section = sectionById.get(id);
      section.order = order;
      return section;
    });
    return candidateCourse.curriculum;
  }, 'Curriculum sections reordered.');
}, true);

const reorderLessons = withAuthorizedCourse(async (req, res, course) => {
  if (!hasOnlyKeys(req.body, ['lessonIds']) || !Object.hasOwn(req.body, 'lessonIds')) {
    return error(res, 400, 'Provide only lessonIds.');
  }
  const section = loadSection(course, req.params.sectionId, res);
  if (!section) return;
  const bodyError = validateReorderIds(req.body.lessonIds, section.lessons, 'lesson');
  if (bodyError) return error(res, 400, bodyError);

  return persistCurriculum(course, res, (candidateCourse) => {
    const candidateSection = candidateCourse.curriculum.find((item) => item.id === section.id);
    const lessonById = new Map(
      candidateSection.lessons.map((lesson) => [lesson.id, lesson])
    );
    candidateSection.lessons = req.body.lessonIds.map((id, order) => {
      const lesson = lessonById.get(id);
      lesson.order = order;
      return lesson;
    });
    return candidateSection.lessons;
  }, 'Curriculum lessons reordered.');
}, true);

const moveLessonToSection = withAuthorizedCourse(async (req, res, course) => {
  if (!hasOnlyKeys(req.body, ['sectionId', 'order'])
    || !mongoose.isObjectIdOrHexString(req.body?.sectionId)
    || (req.body.order !== undefined && (!Number.isInteger(req.body.order) || req.body.order < 0))) {
    return error(res, 400, 'Provide a valid destination sectionId and optional order.');
  }
  const sourceSection = (course.curriculum || []).find((section) => (
    (section.lessons || []).some((lesson) => lesson.id === req.params.lessonId)
  ));
  if (!sourceSection || !mongoose.isObjectIdOrHexString(req.params.lessonId)) {
    return error(res, 404, 'Curriculum item not found.');
  }
  const destinationSection = loadSection(course, req.body.sectionId, res);
  if (!destinationSection) return;

  return persistCurriculum(course, res, (candidateCourse) => {
    const source = candidateCourse.curriculum.find((section) => section.id === sourceSection.id);
    const destination = candidateCourse.curriculum.find((section) => section.id === destinationSection.id);
    const sourceIndex = source.lessons.findIndex((lesson) => lesson.id === req.params.lessonId);
    const [storedItem] = source.lessons.splice(sourceIndex, 1);
    const item = storedItem.toObject({ depopulate: true });
    const order = Math.min(req.body.order ?? destination.lessons.length, destination.lessons.length);
    destination.lessons.splice(order, 0, item);
    source.lessons.forEach((lesson, index) => { lesson.order = index; });
    destination.lessons.forEach((lesson, index) => { lesson.order = index; });
    return item;
  }, 'Curriculum item moved.');
}, true);

module.exports = {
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
};
