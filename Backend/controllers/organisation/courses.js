const Course = require('../../models/course');
const Follow = require('../../models/Follow');
const mongoose = require('mongoose');
const User = require('../../models/Users');
const Organisation = require('../../models/Organisation');
const { deleteImage, uploadImage } = require('../../services/mongodbImageService');
const { notify } = require('../../services/notificationService');
const {
  MediaStorageError,
  validateCourseAssets
} = require('../../services/courseMediaStorage');
const { success, error } = require('../../utils/apiResponse');
const posthog = require('../../config/posthog');
const { validateOptionalHttpsUrl } = require('../../utils/safeUrl');

const hasRichText = (node) => {
  if (!node || typeof node !== 'object') return false;
  return Boolean(
    (typeof node.text === 'string' && node.text.trim())
    || (Array.isArray(node.content) && node.content.some(hasRichText))
  );
};

const hasUsefulBlockContent = (block) => {
  const content = block?.content || {};
  switch (block?.type) {
    case 'text':
      return hasRichText(content.document);
    case 'video':
    case 'document':
    case 'image':
    case 'downloadable_resource':
      return Boolean(content.assetKey || content.url);
    case 'external_resource':
      return Boolean(content.url);
    case 'assessment':
      return Boolean(
        content.instructions?.trim()
        || content.questions?.some((question) => question.prompt?.trim())
      );
    default:
      return false;
  }
};

const lessonHasLearningContent = (lesson) => Boolean(
  lesson.description?.trim()
  || lesson.videoUrl?.trim()
  || lesson.resources?.some((resource) => resource.url?.trim())
  || lesson.contentBlocks?.some(hasUsefulBlockContent)
);

const getCourseMediaAssets = (course) => (course.curriculum || []).flatMap((section) => (
  (section.lessons || []).flatMap((lesson) => (
    (lesson.contentBlocks || [])
      .filter((block) => block.content?.assetKey)
      .map((block) => ({
        assetKey: block.content.assetKey,
        mimeType: block.content.mimeType,
        sizeBytes: block.content.sizeBytes
      }))
  ))
));

const buildPublicationReadiness = (course) => {
  const now = new Date();
  const startDate = course.startDate ? new Date(course.startDate) : null;
  const endDate = course.endDate ? new Date(course.endDate) : null;
  const deadline = course.applicationDeadline ? new Date(course.applicationDeadline) : null;
  const sections = Array.isArray(course.curriculum) ? course.curriculum : [];
  const lessons = sections.flatMap((section) => Array.isArray(section.lessons) ? section.lessons : []);
  const deliveryMode = course.deliveryMode;

  const courseComplete = Boolean(
    course.title?.trim()
    && course.description?.trim()
    && course.category
    && course.targetAudience
    && course.location?.trim()
  );
  const deliveryComplete = Boolean(
    ['online', 'in_person', 'hybrid'].includes(deliveryMode)
    && course.location?.trim()
  );
  const scheduleComplete = Boolean(
    startDate
    && endDate
    && deadline
    && !Number.isNaN(startDate.getTime())
    && !Number.isNaN(endDate.getTime())
    && !Number.isNaN(deadline.getTime())
    && deadline <= startDate
    && startDate < endDate
  );
  const applicationComplete = Boolean(
    Number.isFinite(Number(course.totalSlots))
    && Number(course.totalSlots) > 0
    && Array.isArray(course.applicationQuestions)
    && course.applicationQuestions.some((question) => question?.question?.trim())
  );

  const hasSection = sections.length > 0;
  const hasLesson = lessons.length > 0;
  const meaningfulLessons = lessons.filter((lesson) => (
    lesson?.title?.trim() && lessonHasLearningContent(lesson)
  ));
  const curriculumComplete = Boolean(
    hasSection
    && hasLesson
    && meaningfulLessons.length === lessons.length
  );

  const issues = [];
  if (!courseComplete) issues.push({ section: 'Course information', message: 'Add a title, description, category, audience, and location.' });
  if (!deliveryComplete) issues.push({ section: 'Delivery', message: 'Choose online, in-person, or hybrid delivery and provide the relevant location.' });
  if (!scheduleComplete) {
    issues.push({
      section: 'Schedule',
      message: 'Use a future application deadline before the start date, and ensure the end date is after the start date.'
    });
  }
  if (deadline && deadline < now) {
    issues.push({ section: 'Schedule', message: 'The application deadline must not be in the past.' });
  }
  if (!applicationComplete) issues.push({ section: 'Applications', message: 'Set total slots and add at least one application question.' });
  if (!hasSection) issues.push({ section: 'Curriculum', message: 'Add at least one curriculum section.' });
  else if (!hasLesson) issues.push({ section: 'Curriculum', message: 'Add at least one lesson.' });
  else if (meaningfulLessons.length !== lessons.length) {
    issues.push({
      section: 'Curriculum',
      message: 'Every lesson needs a title and at least one written or media content block.'
    });
  }

  return {
    ready: issues.length === 0,
    status: course.status,
    sections: {
      courseInformation: courseComplete,
      delivery: deliveryComplete,
      schedule: scheduleComplete && !(deadline && deadline < now),
      applications: applicationComplete,
      curriculum: curriculumComplete
    },
    curriculumSummary: {
      sections: sections.length,
      lessons: lessons.length,
      resources: lessons.reduce((total, lesson) => (
        total + (Array.isArray(lesson.resources) ? lesson.resources.length : 0)
      ), 0)
    },
    issues
  };
};

const parseQuestionsPayload = (questions) => {
  if (Array.isArray(questions)) return questions;
  if (questions === undefined || questions === null || questions === '') return [];
  if (typeof questions !== 'string') return null;

  try {
    const parsed = JSON.parse(questions);
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
};

const parseJsonField = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (err) {
    return null;
  }
};

const parseOptionalNumber = (value) => (
  value === undefined || value === null || value === '' ? undefined : Number(value)
);

const validateDraftDates = ({ startDate, endDate, applicationDeadline }) => {
  const parsed = {};
  for (const [field, value] of Object.entries({ startDate, endDate, applicationDeadline })) {
    if (value === undefined || value === null || value === '') continue;
    parsed[field] = new Date(value);
    if (Number.isNaN(parsed[field].getTime())) {
      return `${field} must be a valid date.`;
    }
  }
  if (parsed.startDate && parsed.endDate && parsed.startDate >= parsed.endDate) {
    return 'End date must be after the course start date.';
  }
  if (
    parsed.applicationDeadline
    && parsed.startDate
    && parsed.applicationDeadline >= parsed.startDate
  ) {
    return 'Application deadline must be before the course start date.';
  }
  return null;
};

// @desc    Post a new course
// @route   POST /api/org/courses
// @access  Organisation
const createCourse = async (req, res) => {
  let coverImage;
  try {
    const {
      title,
      subtitle,
      description,
      category,
      targetAudience,
      ageMin,
      ageMax,
      gender,
      location,
      deliveryMode,
      startDate,
      endDate,
      applicationDeadline,
      totalSlots,
      applicationQuestions,
      googleFormLink,
      learningObjectives,
      prerequisites,
      estimatedDuration,
      difficultyLevel,
      language,
      instructorInformation,
      certificateAvailable,
      visibility
    } = req.body;
    const parsedQuestions = applicationQuestions === undefined
      ? []
      : parseQuestionsPayload(applicationQuestions);
    const parsedTotalSlots = parseOptionalNumber(totalSlots);
    const parsedAgeMin = parseOptionalNumber(ageMin);
    const parsedAgeMax = parseOptionalNumber(ageMax);
    const parsedObjectives = parseJsonField(learningObjectives, []);
    const parsedPrerequisites = parseJsonField(prerequisites, []);
    const parsedDuration = parseJsonField(estimatedDuration, undefined);
    const parsedInstructorInformation = parseJsonField(instructorInformation, undefined);
    const parsedCertificateAvailable = certificateAvailable === undefined
      ? undefined
      : certificateAvailable === true || certificateAvailable === 'true';

    if (
      parsedQuestions === null
      || !Array.isArray(parsedObjectives)
      || !Array.isArray(parsedPrerequisites)
      || parsedDuration === null
      || parsedInstructorInformation === null
    ) {
      return error(res, 400, 'Course draft contains invalid structured fields.');
    }
    if (parsedTotalSlots !== undefined && (!Number.isFinite(parsedTotalSlots) || parsedTotalSlots <= 0)) {
      return error(res, 400, 'Total slots must be a valid number greater than 0');
    }
    if (parsedAgeMin !== undefined && !Number.isFinite(parsedAgeMin)) {
      return error(res, 400, 'Minimum age must be a valid number');
    }
    if (parsedAgeMax !== undefined && !Number.isFinite(parsedAgeMax)) {
      return error(res, 400, 'Maximum age must be a valid number');
    }
    const googleFormUrlError = validateOptionalHttpsUrl(googleFormLink, 'Google Form link');
    if (googleFormUrlError) return error(res, 400, googleFormUrlError);
    const dateError = validateDraftDates({ startDate, endDate, applicationDeadline });
    if (dateError) return error(res, 400, dateError);

    coverImage = await uploadImage(req.file);

    const courseData = {
      organisation: req.user.id,
      status: 'draft',
      title: title?.trim() || undefined,
      subtitle: subtitle?.trim() || undefined,
      description: description || undefined,
      category: category || undefined,
      targetAudience: targetAudience || undefined,
      ageMin: parsedAgeMin,
      ageMax: parsedAgeMax,
      gender: gender || undefined,
      location: location?.trim() || undefined,
      deliveryMode: deliveryMode || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      applicationDeadline: applicationDeadline || undefined,
      totalSlots: parsedTotalSlots,
      applicationQuestions: parsedQuestions,
      googleFormLink: googleFormLink || null,
      learningObjectives: parsedObjectives,
      prerequisites: parsedPrerequisites,
      estimatedDuration: parsedDuration,
      difficultyLevel: difficultyLevel || undefined,
      language: language || undefined,
      instructorInformation: parsedInstructorInformation,
      certificateAvailable: parsedCertificateAvailable,
      visibility: visibility || undefined,
      coverImage: coverImage || undefined
    };
    const course = await Course.create(courseData);

    posthog.capture({
      distinctId: req.user.id,
      event: 'course created',
      properties: {
        course_id: course._id.toString(),
        course_title: course.title,
        category: course.category,
        delivery_mode: course.deliveryMode,
        total_slots: course.totalSlots,
        target_audience: course.targetAudience
      }
    });

    return success(res, 201, 'Course created successfully', course);

  } catch (err) {
    await deleteImage(coverImage).catch((cleanupError) => {
      console.error('Failed to remove unreferenced MongoDB course image:', cleanupError.message);
    });
    console.error('Course creation failed:', err);
    if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
      return error(res, err.statusCode, err.message);
    }
    if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
      return error(res, 400, err.message);
    }
    return error(res, 500, 'Unable to create the course.');
  }
};

// @desc    Get all courses by organisation
// @route   GET /api/org/courses
// @access  Organisation
const getOrgCourses = async (req, res) => {
  try {
    const courses = await Course.find({ organisation: req.organizationId || req.user.id })
      .sort({ createdAt: -1 });

    return success(res, 200, 'Courses fetched', courses);

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Discover public courses posted by other organisations
// @route   GET /api/org/courses/discover
// @access  Organisation
const getOrgDiscoverCourses = async (req, res) => {
  try {
    const courses = await Course.find({
      organisation: { $ne: req.user.id },
      status: 'published',
      applicationDeadline: { $gte: new Date() },
      $and: [{
        $or: [
          { visibility: 'public' },
          { visibility: { $exists: false } }
        ]
      }]
    })
      .populate('organisation', 'name type location logo')
      .sort({ createdAt: -1 })
      .lean();

    const follows = await Follow.find({
      follower: req.user.id,
      followingModel: 'Organisation'
    }).select('following').lean();
    const followedOrganisationIds = new Set(follows.map((follow) => follow.following.toString()));

    const feed = courses.map((course) => ({
      ...course,
      isFollowed: followedOrganisationIds.has(course.organisation?._id?.toString())
    }));

    return success(res, 200, 'Public courses fetched', feed);
  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Get single course
// @route   GET /api/org/courses/:id
// @access  Organisation
const getOrgCourse = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return error(res, 400, 'Invalid course ID');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.organizationId || req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    return success(res, 200, 'Course fetched', course);

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Update course
// @route   PUT /api/org/courses/:id
// @access  Organisation
const updateCourse = async (req, res) => {
  let uploadedCoverImage;
  try {
    const {
      title,
      subtitle,
      description,
      category,
      targetAudience,
      ageMin,
      ageMax,
      gender,
      location,
      deliveryMode,
      startDate,
      endDate,
      applicationDeadline,
      totalSlots,
      applicationQuestions,
      googleFormLink,
      learningObjectives,
      prerequisites,
      estimatedDuration,
      difficultyLevel,
      language,
      instructorInformation,
      certificateAvailable,
      visibility
    } = req.body;
    const parsedQuestions = applicationQuestions === undefined
      ? undefined
      : parseQuestionsPayload(applicationQuestions);
    const parsedTotalSlots = totalSlots === undefined ? undefined : Number(totalSlots);
    const parsedAgeMin = ageMin === undefined || ageMin === '' ? undefined : Number(ageMin);
    const parsedAgeMax = ageMax === undefined || ageMax === '' ? undefined : Number(ageMax);
    const parsedObjectives = parseJsonField(learningObjectives, undefined);
    const parsedPrerequisites = parseJsonField(prerequisites, undefined);
    const parsedDuration = parseJsonField(estimatedDuration, undefined);
    const parsedInstructorInformation = parseJsonField(instructorInformation, undefined);
    const parsedCertificateAvailable = certificateAvailable === undefined
      ? undefined
      : certificateAvailable === true || certificateAvailable === 'true';

    if (parsedQuestions === null) {
      return error(res, 400, 'Invalid application questions payload');
    }
    if (
      parsedObjectives === null
      || (parsedObjectives !== undefined && !Array.isArray(parsedObjectives))
      || parsedPrerequisites === null
      || (parsedPrerequisites !== undefined && !Array.isArray(parsedPrerequisites))
      || parsedDuration === null
      || parsedInstructorInformation === null
    ) {
      return error(res, 400, 'Course update contains invalid structured fields.');
    }

    if (parsedTotalSlots !== undefined && (!Number.isFinite(parsedTotalSlots) || parsedTotalSlots <= 0)) {
      return error(res, 400, 'Total slots must be a valid number greater than 0');
    }
    if (googleFormLink !== undefined) {
      const googleFormUrlError = validateOptionalHttpsUrl(googleFormLink, 'Google Form link');
      if (googleFormUrlError) return error(res, 400, googleFormUrlError);
    }

    if (ageMin !== undefined && parsedAgeMin !== undefined && !Number.isFinite(parsedAgeMin)) {
      return error(res, 400, 'Minimum age must be a valid number');
    }

    if (ageMax !== undefined && parsedAgeMax !== undefined && !Number.isFinite(parsedAgeMax)) {
      return error(res, 400, 'Maximum age must be a valid number');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    if (course.status === 'published') {
      return error(res, 400, 'Cannot edit a published course. Close it first.');
    }

    const dateError = validateDraftDates({
      startDate: startDate !== undefined ? startDate : course.startDate,
      endDate: endDate !== undefined ? endDate : course.endDate,
      applicationDeadline: applicationDeadline !== undefined
        ? applicationDeadline
        : course.applicationDeadline
    });
    if (dateError) return error(res, 400, dateError);

    const updateData = {};

    if (title !== undefined) updateData.title = title;
    if (subtitle !== undefined) updateData.subtitle = subtitle;
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    if (targetAudience !== undefined) updateData.targetAudience = targetAudience;
    if (ageMin !== undefined) updateData.ageMin = parsedAgeMin;
    if (ageMax !== undefined) updateData.ageMax = parsedAgeMax;
    if (gender !== undefined) updateData.gender = gender;
    if (location !== undefined) updateData.location = location;
    if (deliveryMode !== undefined) updateData.deliveryMode = deliveryMode;
    if (startDate !== undefined) updateData.startDate = startDate;
    if (endDate !== undefined) updateData.endDate = endDate;
    if (applicationDeadline !== undefined) updateData.applicationDeadline = applicationDeadline;
    if (parsedTotalSlots !== undefined) updateData.totalSlots = parsedTotalSlots;
    if (parsedQuestions !== undefined) updateData.applicationQuestions = parsedQuestions;
    if (parsedObjectives !== undefined) updateData.learningObjectives = parsedObjectives;
    if (parsedPrerequisites !== undefined) updateData.prerequisites = parsedPrerequisites;
    if (parsedDuration !== undefined) updateData.estimatedDuration = parsedDuration;
    if (difficultyLevel !== undefined) updateData.difficultyLevel = difficultyLevel;
    if (language !== undefined) updateData.language = language;
    if (parsedInstructorInformation !== undefined) updateData.instructorInformation = parsedInstructorInformation;
    if (parsedCertificateAvailable !== undefined) updateData.certificateAvailable = parsedCertificateAvailable;
    if (visibility !== undefined) updateData.visibility = visibility;
    if (googleFormLink !== undefined) {
      updateData.googleFormLink = googleFormLink || null;
    }
    const previousCoverImage = course.coverImage;
    if (req.file) {
      uploadedCoverImage = await uploadImage(req.file);
      updateData.coverImage = uploadedCoverImage;
    }

    const updatedCourse = await Course.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (uploadedCoverImage) {
      await deleteImage(previousCoverImage).catch((err) => {
        console.error('Failed to remove replaced MongoDB course image:', err.message);
      });
    }

    return success(res, 200, 'Course updated', updatedCourse);

  } catch (err) {
    await deleteImage(uploadedCoverImage).catch((cleanupError) => {
      console.error('Failed to remove unreferenced MongoDB course image:', cleanupError.message);
    });
    console.error('Course update failed:', err);
    if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
      return error(res, err.statusCode, err.message);
    }
    if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
      return error(res, 400, err.message);
    }
    return error(res, 500, 'Unable to update the course.');
  }
};

// @desc    Publish course
// @route   PUT /api/org/courses/:id/publish
// @access  Organisation
const getPublicationReadiness = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return error(res, 400, 'Invalid course ID');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.user.id
    }).lean();

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    const readiness = buildPublicationReadiness(course);
    try {
      await validateCourseAssets({
        organisationId: String(course.organisation),
        courseId: String(course._id),
        assets: getCourseMediaAssets(course)
      });
    } catch (mediaError) {
      if (!(mediaError instanceof MediaStorageError)) throw mediaError;
      readiness.ready = false;
      readiness.sections.media = false;
      readiness.issues.push({ section: 'Media', message: mediaError.message });
    }
    if (readiness.sections.media === undefined) readiness.sections.media = true;
    return success(res, 200, 'Publication readiness checked', readiness);
  } catch (err) {
    return error(res, 500, 'Unable to check course publication readiness');
  }
};

const publishCourse = async (req, res) => {
  try {
    const organisation = await Organisation.findById(req.user.id).select('isActive status');
    if (!organisation || !organisation.isActive || organisation.status !== 'approved') {
      return error(res, 403, 'Your organisation is not active and approved');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    if (course.status === 'published') {
      return error(res, 400, 'Course is already published');
    }
    if (!['draft', 'closed'].includes(course.status)) {
      return error(res, 400, 'Only draft or closed courses can be published');
    }

    const readiness = buildPublicationReadiness(course);
    if (!readiness.ready) {
      return error(
        res,
        400,
        'Course is not ready for publication',
        readiness
      );
    }

    try {
      await validateCourseAssets({
        organisationId: String(course.organisation),
        courseId: String(course._id),
        assets: getCourseMediaAssets(course)
      });
    } catch (mediaError) {
      if (mediaError instanceof MediaStorageError) {
        return error(res, mediaError.statusCode, mediaError.message);
      }
      console.error('Course media validation failed:', mediaError);
      return error(res, 502, 'Unable to verify course media before publication.');
    }

    course.status = 'published';
    await course.save();

    // Notify youth with matching category preferences
    const matchingYouth = await User.find({
      role: 'youth',
      isActive: true,
      categoryPreferences: course.category
    });

    await Promise.all(matchingYouth.map((youth) =>
      notify({
        recipient: youth._id,
        recipientModel: 'User',
        title: 'New Course Matching Your Interests',
        message: `${course.title} has just been posted by ${req.user.name || 'an organisation'} in ${course.location}. ${course.totalSlots} slots available - apply before ${new Date(course.applicationDeadline).toLocaleDateString()}.`,
        type: 'course_published',
        reference: course._id,
        referenceModel: 'Course',
        sender: req.user.id,
        senderModel: 'Organisation'
      })
    ));

    posthog.capture({
      distinctId: req.user.id,
      event: 'course published',
      properties: {
        course_id: course._id.toString(),
        course_title: course.title,
        category: course.category,
        delivery_mode: course.deliveryMode,
        total_slots: course.totalSlots,
        location: course.location,
        target_audience: course.targetAudience,
        notified_youth_count: matchingYouth.length
      }
    });

    return success(res, 200, 'Course published successfully', course);

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Close course
// @route   PUT /api/org/courses/:id/close
// @access  Organisation
const closeCourse = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    course.status = 'closed';
    await course.save();

    posthog.capture({
      distinctId: req.user.id,
      event: 'course closed',
      properties: {
        course_id: course._id.toString(),
        course_title: course.title,
        category: course.category
      }
    });

    return success(res, 200, 'Course closed', course);

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Archive course
// @route   PUT /api/org/courses/:id/archive
// @access  Organisation
const archiveCourse = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return error(res, 400, 'Invalid course ID');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.organizationId || req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }
    if (course.status === 'archived') {
      return error(res, 400, 'Course is already archived');
    }

    course.status = 'archived';
    await course.save();

    posthog.capture({
      distinctId: req.user.id,
      event: 'course archived',
      properties: {
        course_id: course._id.toString(),
        course_title: course.title
      }
    });

    return success(res, 200, 'Course archived', course);
  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Delete course
// @route   DELETE /api/org/courses/:id
// @access  Organisation
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      organisation: req.user.id
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    if (course.status === 'published') {
      return error(res, 400, 'Cannot delete a published course. Close it first.');
    }

    await course.deleteOne();

    return success(res, 200, 'Course deleted');

  } catch (err) {
    return error(res, 500, err.message);
  }
};

module.exports = {
  buildPublicationReadiness,
  createCourse,
  getOrgCourses,
  getOrgDiscoverCourses,
  getOrgCourse,
  updateCourse,
  getPublicationReadiness,
  publishCourse,
  closeCourse,
  archiveCourse,
  deleteCourse
};