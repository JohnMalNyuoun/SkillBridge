const mongoose = require('mongoose');
const Application = require('../../models/Application');
const Course = require('../../models/course');
const { success, error } = require('../../utils/apiResponse');

const loadCourse = async (req, res) => {
  const actor = req.curriculumActor;
  if (!actor || !req.organizationId || !['organisation', 'org_admin', 'staff'].includes(actor.role)) {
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
    error(res, 403, 'Staff may review assessments only for courses assigned to them.');
    return null;
  }
  return course;
};

const getAssessmentSubmissions = async (req, res) => {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    const blockMap = new Map();
    for (const section of course.curriculum || []) {
      for (const lesson of section.lessons || []) {
        for (const block of lesson.contentBlocks || []) {
          if (block.type === 'assessment') {
            blockMap.set(block.id, {
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              title: block.content.title || 'Assessment',
              kind: block.content.kind || 'quiz',
              instructions: block.content.instructions || '',
              questions: block.content.questions || []
            });
          }
        }
      }
    }

    const applications = await Application.find({
      course: course._id,
      status: 'accepted',
      'assessmentSubmissions.0': { $exists: true }
    })
      .select('youth assessmentSubmissions')
      .populate('youth', 'fullName email')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    const submissions = applications.flatMap((application) => (
      (application.assessmentSubmissions || [])
        .filter((submission) => blockMap.has(submission.blockId))
        .map((submission) => ({
          ...submission,
          youth: application.youth,
          assessment: blockMap.get(submission.blockId)
        }))
    )).sort((left, right) => (
      new Date(right.submittedAt).getTime() - new Date(left.submittedAt).getTime()
    ));

    return success(res, 200, 'Assessment submissions fetched.', submissions);
  } catch (err) {
    console.error('Unable to fetch assessment submissions:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to load assessment submissions.');
  }
};

const gradeAssessmentSubmission = async (req, res) => {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    const { submissionId } = req.params;
    const score = Number(req.body?.score);
    const feedback = req.body?.feedback;
    if (!mongoose.isObjectIdOrHexString(submissionId)) {
      return error(res, 400, 'Invalid assessment submission ID.');
    }
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return error(res, 400, 'Score must be a number from 0 to 100.');
    }
    if (feedback !== undefined && (typeof feedback !== 'string' || feedback.length > 10000)) {
      return error(res, 400, 'Feedback must be a text value of 10,000 characters or fewer.');
    }

    const application = await Application.findOne({
      course: course._id,
      status: 'accepted',
      'assessmentSubmissions.id': submissionId
    });
    if (!application) return error(res, 404, 'Assessment submission not found.');
    const submission = application.assessmentSubmissions.find((item) => item.id === submissionId);
    if (submission.status === 'graded') {
      return error(res, 409, 'This submission has already been graded.');
    }
    submission.score = score;
    submission.feedback = (feedback || '').trim();
    submission.status = 'graded';
    submission.gradedAt = new Date();
    if (req.curriculumActor.role !== 'organisation') {
      submission.gradedBy = req.curriculumActor._id;
    }
    await application.save();

    return success(res, 200, 'Assessment submission graded.', {
      id: submission.id,
      score: submission.score,
      feedback: submission.feedback,
      status: submission.status,
      gradedAt: submission.gradedAt
    });
  } catch (err) {
    console.error('Unable to grade assessment submission:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to grade the assessment submission.');
  }
};

module.exports = { getAssessmentSubmissions, gradeAssessmentSubmission };
