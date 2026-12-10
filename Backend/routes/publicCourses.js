const express = require('express');
const mongoose = require('mongoose');
const Course = require('../models/course');
const { success, error } = require('../utils/apiResponse');

const router = express.Router();
const publicCategories = new Set([
  'technology',
  'business',
  'health',
  'education',
  'vocational',
  'language',
  'leadership',
  'other'
]);
const publicDeliveryModes = new Set(['in_person', 'online', 'hybrid']);
const publicDifficultyLevels = new Set(['beginner', 'intermediate', 'advanced', 'all_levels']);
const publicSorts = {
  popular: { filledSlots: -1, createdAt: -1, _id: 1 },
  highestRated: { createdAt: -1, _id: 1 },
  recent: { createdAt: -1, _id: 1 },
  az: { title: 1, _id: 1 }
};

const normalizePagination = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildPublicCourse = (course) => {
  const organisation = course.organisation && typeof course.organisation === 'object'
    ? {
      _id: course.organisation._id,
      name: course.organisation.name,
      type: course.organisation.type,
      location: course.organisation.location,
      logo: course.organisation.logo
    }
    : null;

  return {
    _id: course._id,
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    learningObjectives: Array.isArray(course.learningObjectives) ? course.learningObjectives : [],
    prerequisites: Array.isArray(course.prerequisites) ? course.prerequisites : [],
    estimatedDuration: course.estimatedDuration,
    difficultyLevel: course.difficultyLevel,
    language: course.language,
    instructorInformation: course.instructorInformation,
    certificateAvailable: Boolean(course.certificateAvailable),
    category: course.category,
    targetAudience: course.targetAudience,
    gender: course.gender,
    location: course.location,
    deliveryMode: course.deliveryMode,
    startDate: course.startDate,
    endDate: course.endDate,
    applicationDeadline: course.applicationDeadline,
    totalSlots: course.totalSlots,
    filledSlots: course.filledSlots,
    createdAt: course.createdAt,
    googleFormLink: course.googleFormLink,
    coverImage: course.coverImage,
    organisation,
    applicationQuestions: (Array.isArray(course.applicationQuestions) ? course.applicationQuestions : [])
      .map((question) => ({
        question: question.question,
        fieldType: question.fieldType,
        isRequired: question.isRequired,
        options: Array.isArray(question.options) ? question.options : []
      })),
    curriculum: (Array.isArray(course.curriculum) ? course.curriculum : [])
      .sort((left, right) => (left.order || 0) - (right.order || 0))
      .map((section) => ({
        id: section.id,
        title: section.title,
        description: section.description,
        lessons: (Array.isArray(section.lessons) ? section.lessons : [])
          .sort((left, right) => (left.order || 0) - (right.order || 0))
          .map((lesson) => ({
            id: lesson.id,
            title: lesson.title,
            description: lesson.description
          }))
      }))
  };
};

router.get('/', async (req, res) => {
  try {
    const page = normalizePagination(req.query.page, 1, 1000);
    const limit = normalizePagination(req.query.limit, 12, 50);
    const filter = {
      status: 'published',
      applicationDeadline: { $gte: new Date() },
      $and: [{
        $or: [
          { visibility: 'public' },
          { visibility: { $exists: false } }
        ]
      }]
    };

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      const category = req.query.category.trim();
      if (!publicCategories.has(category)) {
        return error(res, 400, 'Invalid course category.');
      }
      filter.category = category;
    }
    if (typeof req.query.deliveryMode === 'string' && req.query.deliveryMode.trim()) {
      const deliveryMode = req.query.deliveryMode.trim();
      if (!publicDeliveryModes.has(deliveryMode)) {
        return error(res, 400, 'Invalid delivery mode.');
      }
      filter.deliveryMode = deliveryMode;
    }
    if (typeof req.query.difficultyLevel === 'string' && req.query.difficultyLevel.trim()) {
      const difficultyLevel = req.query.difficultyLevel.trim();
      if (!publicDifficultyLevels.has(difficultyLevel)) {
        return error(res, 400, 'Invalid course level.');
      }
      filter.difficultyLevel = difficultyLevel;
    }
    const sortBy = typeof req.query.sortBy === 'string' && req.query.sortBy
      ? req.query.sortBy
      : 'recent';
    if (!Object.hasOwn(publicSorts, sortBy)) {
      return error(res, 400, 'Invalid course sort option.');
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const safeSearch = req.query.search.trim().slice(0, 100);
      const escapedSearch = escapeRegex(safeSearch);
      filter.$and.push({ $or: [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
        { location: { $regex: escapedSearch, $options: 'i' } }
      ] });
    }

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .select('title subtitle description learningObjectives prerequisites estimatedDuration difficultyLevel language instructorInformation certificateAvailable category targetAudience gender location deliveryMode startDate endDate applicationDeadline totalSlots filledSlots createdAt googleFormLink coverImage applicationQuestions curriculum organisation')
        .populate('organisation', 'name type location logo')
        .sort(publicSorts[sortBy])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Course.countDocuments(filter)
    ]);

    return success(res, 200, 'Public courses fetched', {
      courses: courses.map(buildPublicCourse),
      pagination: {
        page,
        limit,
        total,
        pageCount: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    console.error('Public course catalogue failed:', err);
    return error(res, 500, 'Unable to load the course catalogue.');
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return error(res, 400, 'Invalid course ID.');
    }

    const course = await Course.findOne({
      _id: req.params.id,
      status: 'published',
      applicationDeadline: { $gte: new Date() },
      $and: [{
        $or: [
          { visibility: { $in: ['public', 'unlisted'] } },
          { visibility: { $exists: false } }
        ]
      }]
    })
      .select('title subtitle description learningObjectives prerequisites estimatedDuration difficultyLevel language instructorInformation certificateAvailable category targetAudience gender location deliveryMode startDate endDate applicationDeadline totalSlots filledSlots createdAt googleFormLink coverImage applicationQuestions curriculum organisation')
      .populate('organisation', 'name type location logo')
      .lean();

    if (!course) {
      return error(res, 404, 'This course is no longer available.');
    }

    return success(res, 200, 'Public course fetched', buildPublicCourse(course));
  } catch (err) {
    console.error('Public course detail failed:', err);
    return error(res, 500, 'Unable to load this course.');
  }
});

module.exports = router;
module.exports.buildPublicCourse = buildPublicCourse;
module.exports.normalizePagination = normalizePagination;
