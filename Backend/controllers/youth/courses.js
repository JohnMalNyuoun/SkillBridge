const mongoose = require('mongoose');
const Course = require('../../models/course');
const Application = require('../../models/Application');
const CourseEngagement = require('../../models/CourseEngagement');
const Organisation = require('../../models/Organisation');
const User = require('../../models/Users');
const posthog = require('../../config/posthog');
const { success, error } = require('../../utils/apiResponse');
const {
  serializeLearnerContentBlocks,
  serializeLearnerCurriculum,
  serializeLearnerCourseSummary,
  serializeLearnerCourseDetail
} = require('../../utils/learnerCourseSerializer');

const listedCourseVisibility = {
  $or: [
    { visibility: 'public' },
    { visibility: { $exists: false } }
  ]
};
const linkedCourseVisibility = {
  $or: [
    { visibility: { $in: ['public', 'unlisted'] } },
    { visibility: { $exists: false } }
  ]
};

const courseCategories = new Set([
  'technology',
  'business',
  'health',
  'education',
  'vocational',
  'language',
  'leadership',
  'other'
]);
const deliveryModes = new Set(['in_person', 'online', 'hybrid']);
const courseLevels = new Set(['beginner', 'intermediate', 'advanced', 'all_levels']);
const targetAudiences = new Set(['refugee', 'host_community', 'both']);
const courseSorts = {
  popular: { filledSlots: -1, createdAt: -1, _id: 1 },
  highestRated: { createdAt: -1, _id: 1 },
  recent: { createdAt: -1, _id: 1 },
  az: { title: 1, _id: 1 }
};
const courseCardFields = [
  'title',
  'description',
  'category',
  'location',
  'deliveryMode',
  'applicationDeadline',
  'totalSlots',
  'filledSlots',
  'createdAt',
  'estimatedDuration',
  'difficultyLevel',
  'coverImage',
  'instructorInformation.name',
  'organisation'
].join(' ');

const normalizePagination = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureEngagement = async (courseId) => {
  let engagement = await CourseEngagement.findOne({ course: courseId });

  if (!engagement) {
    engagement = await CourseEngagement.create({
      course: courseId,
      reactions: [],
      comments: []
    });
  }

  return engagement;
};

// @desc    Get all published courses
// @route   GET /api/youth/courses
// @access  Youth
const getAllCourses = async (req, res) => {
  try {
    const page = normalizePagination(req.query.page, 1, 1000);
    const limit = normalizePagination(req.query.limit, 12, 50);
    const now = new Date();

    const filter = {
      status: 'published',
      applicationDeadline: { $gte: now },
      $and: [listedCourseVisibility]
    };

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const deliveryMode = typeof req.query.deliveryMode === 'string'
      ? req.query.deliveryMode.trim()
      : '';
    const difficultyLevel = typeof req.query.difficultyLevel === 'string'
      ? req.query.difficultyLevel.trim()
      : '';
    const targetAudience = typeof req.query.targetAudience === 'string'
      ? req.query.targetAudience.trim()
      : '';
    const sortBy = typeof req.query.sortBy === 'string' && req.query.sortBy
      ? req.query.sortBy
      : 'recent';
    const rating = typeof req.query.rating === 'string' ? req.query.rating : 'all';
    if (category && !courseCategories.has(category)) return error(res, 400, 'Invalid course category.');
    if (deliveryMode && !deliveryModes.has(deliveryMode)) return error(res, 400, 'Invalid delivery mode.');
    if (difficultyLevel && !courseLevels.has(difficultyLevel)) return error(res, 400, 'Invalid course level.');
    if (targetAudience && !targetAudiences.has(targetAudience)) return error(res, 400, 'Invalid target audience.');
    if (!Object.hasOwn(courseSorts, sortBy)) return error(res, 400, 'Invalid course sort option.');
    if (!['all', 'unrated', '3', '4'].includes(rating)) return error(res, 400, 'Invalid course rating filter.');

    if (category) filter.category = category;
    if (deliveryMode) filter.deliveryMode = deliveryMode;
    if (difficultyLevel) filter.difficultyLevel = difficultyLevel;
    if (targetAudience) filter.targetAudience = { $in: [targetAudience, 'both'] };

    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (rawSearch) {
      const escapedSearch = escapeRegex(rawSearch.slice(0, 100));
      const searchConditions = [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
        { location: { $regex: escapedSearch, $options: 'i' } },
        { 'instructorInformation.name': { $regex: escapedSearch, $options: 'i' } }
      ];
      const organisations = await Organisation.find({
        name: { $regex: escapedSearch, $options: 'i' }
      }).select('_id').lean();
      if (organisations.length) {
        searchConditions.push({ organisation: { $in: organisations.map(({ _id }) => _id) } });
      }
      filter.$and.push({ $or: searchConditions });
    }

    if (rating === '3' || rating === '4') {
      // The course schema has no rating source, so these filters currently match no courses.
      filter._id = { $in: [] };
    }

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .select(courseCardFields)
        .populate('organisation', 'name')
        .sort(courseSorts[sortBy])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Course.countDocuments(filter)
    ]);

    const courseIds = courses.map((course) => course._id);
    const engagementSummaries = courseIds.length
      ? await CourseEngagement.aggregate([
        { $match: { course: { $in: courseIds } } },
        {
          $project: {
            course: 1,
            reactionsCount: { $size: { $ifNull: ['$reactions', []] } },
            commentsCount: { $size: { $ifNull: ['$comments', []] } },
            reactedByMe: {
              $in: [new mongoose.Types.ObjectId(req.user.id), { $ifNull: ['$reactions', []] }]
            },
            recentComments: {
              $slice: [{ $reverseArray: { $ifNull: ['$comments', []] } }, 3]
            }
          }
        }
      ])
      : [];
    const commentUserIds = [...new Set(engagementSummaries.flatMap((engagement) => (
      engagement.recentComments.map((comment) => String(comment.user))
    )))];
    const commentUsers = commentUserIds.length
      ? await User.find({ _id: { $in: commentUserIds } }).select('fullName photo').lean()
      : [];
    const commentUserById = new Map(commentUsers.map((user) => [String(user._id), user]));
    const engagementByCourseId = new Map(engagementSummaries.map((engagement) => [
      String(engagement.course),
      {
        reactionsCount: engagement.reactionsCount,
        commentsCount: engagement.commentsCount,
        reactedByMe: engagement.reactedByMe,
        recentComments: engagement.recentComments.map((comment) => {
          const user = commentUserById.get(String(comment.user));
          return {
            _id: comment._id,
            text: comment.text,
            createdAt: comment.createdAt,
            user: {
              fullName: user?.fullName || 'User',
              photo: user?.photo || null
            }
          };
        })
      }
    ]));
    const resultCourses = courses.map((course) => {
      const engagement = engagementByCourseId.get(String(course._id)) || {
        reactionsCount: 0,
        commentsCount: 0,
        reactedByMe: false,
        recentComments: []
      };
      return serializeLearnerCourseSummary(course, engagement);
    });

    return success(res, 200, 'Courses fetched', {
      courses: resultCourses,
      pagination: {
        page,
        limit,
        total,
        pageCount: Math.max(1, Math.ceil(total / limit))
      }
    });

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Get classroom for an accepted learner
// @route   GET /api/youth/courses/:courseId/classroom
// @access  Youth with an accepted application
const getCourseClassroom = async (req, res) => {
  try {
    const { courseId } = req.params;
    if (!mongoose.isObjectIdOrHexString(courseId)) {
      return error(res, 400, 'Invalid course ID');
    }

    const application = await Application.findOne({
      youth: req.user.id,
      course: courseId,
      status: 'accepted'
    })
      .select('course learningProgress assessmentSubmissions')
      .lean();

    if (!application) {
      return error(res, 404, 'Accepted course application not found');
    }

    const course = await Course.findById(application.course)
      .select('title description category deliveryMode location startDate endDate coverImage curriculum')
      .lean();

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    const learningProgress = application.learningProgress || {};
    const curriculum = serializeLearnerCurriculum(course.curriculum, { includeContent: true });

    return success(res, 200, 'Course classroom fetched', {
      course: {
        _id: course._id,
        title: course.title,
        description: course.description,
        category: course.category,
        deliveryMode: course.deliveryMode,
        location: course.location,
        startDate: course.startDate,
        endDate: course.endDate,
        coverImage: course.coverImage || null,
        curriculum
      },
      learningProgress: {
        completedLessons: Array.isArray(learningProgress.completedLessons)
          ? learningProgress.completedLessons.map((lesson) => ({
            lessonId: lesson.lessonId,
            completedAt: lesson.completedAt
          }))
          : [],
        ...(learningProgress.currentLessonId
          ? { currentLessonId: learningProgress.currentLessonId }
          : {}),
        ...(learningProgress.lastAccessedAt
          ? { lastAccessedAt: learningProgress.lastAccessedAt }
          : {}),
        ...(Array.isArray(application.assessmentSubmissions) && application.assessmentSubmissions.length > 0
          ? {
            assessmentSubmissions: application.assessmentSubmissions.map((submission) => ({
              id: submission.id,
              lessonId: submission.lessonId,
              blockId: submission.blockId,
              status: submission.status,
              score: submission.gradePublished ? (submission.score ?? null) : null,
              feedback: submission.gradePublished ? (submission.feedback || '') : '',
              submittedAt: submission.submittedAt,
              gradedAt: submission.gradePublished ? (submission.gradedAt || null) : null
            }))
          }
          : {}),
        updatedAt: learningProgress.updatedAt || null
      }
    });
  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Get single course
// @route   GET /api/youth/courses/:id
// @access  Youth
const getCourse = async (req, res) => {
  try {
    const now = new Date();
    const courseDocument = await Course.findOne({
      _id: req.params.id,
      status: 'published',
      applicationDeadline: { $gte: now },
      $and: [linkedCourseVisibility]
    })
      .select('title subtitle description learningObjectives prerequisites estimatedDuration difficultyLevel language instructorInformation certificateAvailable category targetAudience ageMin ageMax gender location deliveryMode startDate endDate applicationDeadline totalSlots filledSlots applicationQuestions googleFormLink coverImage status curriculum')
      .populate('organisation', 'name type location logo');

    if (!courseDocument) {
      return error(res, 404, 'Course not found');
    }

    const course = serializeLearnerCourseDetail(courseDocument.toObject());

    posthog.capture({
      distinctId: req.user.id.toString(),
      event: 'course viewed',
      properties: {
        course_id: course._id.toString(),
        course_title: course.title,
        org_id: course.organisation?._id?.toString(),
        org_name: course.organisation?.name
      }
    });

    return success(res, 200, 'Course fetched', course);

  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Get engagement for a course
// @route   GET /api/youth/courses/:id/engagement
// @access  Youth
const getCourseEngagement = async (req, res) => {
  try {
    const now = new Date();
    const course = await Course.findOne({
      _id: req.params.id,
      status: 'published',
      applicationDeadline: { $gte: now },
      $and: [linkedCourseVisibility]
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    const engagement = await ensureEngagement(req.params.id);
    await engagement.populate('comments.user', 'fullName photo');

    const reactedByMe = engagement.reactions.some(
      (userId) => userId.toString() === req.user.id
    );

    return success(res, 200, 'Course engagement fetched', {
      reactionsCount: engagement.reactions.length,
      commentsCount: engagement.comments.length,
      reactedByMe,
      recentComments: engagement.comments
        .slice(-5)
        .reverse()
        .map((comment) => ({
          _id: comment._id,
          text: comment.text,
          createdAt: comment.createdAt,
          user: {
            fullName: comment.user?.fullName || 'User',
            photo: comment.user?.photo || null
          }
        }))
    });
  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Toggle reaction for a course
// @route   PUT /api/youth/courses/:id/reaction
// @access  Youth
const toggleCourseReaction = async (req, res) => {
  try {
    const now = new Date();
    const course = await Course.findOne({
      _id: req.params.id,
      status: 'published',
      applicationDeadline: { $gte: now },
      $and: [linkedCourseVisibility]
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    const engagement = await ensureEngagement(req.params.id);
    const existingIndex = engagement.reactions.findIndex(
      (userId) => userId.toString() === req.user.id
    );

    let reacted;

    if (existingIndex >= 0) {
      engagement.reactions.splice(existingIndex, 1);
      reacted = false;
    } else {
      engagement.reactions.push(req.user.id);
      reacted = true;
    }

    await engagement.save();

    return success(res, 200, 'Reaction updated', {
      reacted,
      reactionsCount: engagement.reactions.length,
      commentsCount: engagement.comments.length
    });
  } catch (err) {
    return error(res, 500, err.message);
  }
};

// @desc    Add comment to a course
// @route   POST /api/youth/courses/:id/comments
// @access  Youth
const addCourseComment = async (req, res) => {
  try {
    const now = new Date();
    const course = await Course.findOne({
      _id: req.params.id,
      status: 'published',
      applicationDeadline: { $gte: now },
      $and: [linkedCourseVisibility]
    });

    if (!course) {
      return error(res, 404, 'Course not found');
    }

    const text = (req.body?.text || '').trim();

    if (!text) {
      return error(res, 400, 'Comment text is required');
    }

    const engagement = await ensureEngagement(req.params.id);
    engagement.comments.push({ user: req.user.id, text });

    await engagement.save();
    await engagement.populate('comments.user', 'fullName photo');

    const latestComment = engagement.comments[engagement.comments.length - 1];

    return success(res, 201, 'Comment added', {
      commentsCount: engagement.comments.length,
      comment: {
        _id: latestComment._id,
        text: latestComment.text,
        createdAt: latestComment.createdAt,
        user: {
          fullName: latestComment.user?.fullName || 'User',
          photo: latestComment.user?.photo || null
        }
      }
    });
  } catch (err) {
    return error(res, 500, err.message);
  }
};

module.exports = {
  getAllCourses,
  getCourse,
  getCourseClassroom,
  getCourseEngagement,
  toggleCourseReaction,
  addCourseComment,
  learnerSafeContentBlocks: serializeLearnerContentBlocks
};