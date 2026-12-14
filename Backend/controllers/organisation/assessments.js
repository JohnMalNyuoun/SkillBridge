const mongoose = require('mongoose');
const Application = require('../../models/Application');
const Course = require('../../models/course');
const { success, error } = require('../../utils/apiResponse');
const { notify } = require('../../services/notificationService');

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
        .filter((submission) => blockMap.has(submission.blockId) && submission.status !== 'draft')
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
    const publish = req.body?.publish === true;
    const returnForRevision = req.body?.returnForRevision === true;
    const rubricResults = Array.isArray(req.body?.rubricResults)
      ? req.body.rubricResults.slice(0, 100)
      : [];
    if (!mongoose.isObjectIdOrHexString(submissionId)) {
      return error(res, 400, 'Invalid assessment submission ID.');
    }
    if (!returnForRevision && (!Number.isFinite(score) || score < 0 || score > 100)) {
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
    if (submission.gradePublished && publish) {
      const reason = typeof req.body?.correctionReason === 'string'
        ? req.body.correctionReason.trim()
        : '';
      if (!reason) return error(res, 400, 'A correction reason is required for a published grade.');
      submission.revisionHistory.push({
        previousScore: submission.score,
        previousFeedback: submission.feedback,
        reason,
        correctedBy: req.curriculumActor._id,
        correctedAt: new Date()
      });
    }
    if (!returnForRevision) submission.score = score;
    submission.feedback = (feedback || '').trim();
    submission.rubricResults = rubricResults.map((item) => ({
      criterion: String(item.criterion || '').slice(0, 500),
      marks: Number(item.marks) || 0,
      maximumMarks: Number(item.maximumMarks) || 0
    }));
    submission.gradeDraft = publish ? undefined : {
      score,
      feedback: submission.feedback,
      rubricResults: submission.rubricResults,
      savedAt: new Date()
    };
    if (returnForRevision) {
      submission.status = 'returned';
      submission.gradePublished = false;
    } else if (publish) {
      submission.status = 'graded';
      submission.gradePublished = true;
      submission.publishedAt = new Date();
      submission.gradedAt = new Date();
    } else {
      submission.status = 'under_review';
    }
    if (req.curriculumActor.role !== 'organisation') {
      submission.gradedBy = req.curriculumActor._id;
    }
    await application.save();

    await notify({
      recipient: application.youth,
      recipientModel: 'User',
      title: returnForRevision
        ? 'Assignment returned for revision'
        : (publish
          ? (req.body?.correctionReason ? 'Published grade corrected' : 'Assessment grade published')
          : 'Assessment grading saved'),
      message: returnForRevision
        ? 'Your instructor returned the assessment for revision.'
        : (publish ? `Your result for ${course.title} is now available.` : 'Your grading draft is saved and has not been published.'),
      type: returnForRevision
        ? 'assessment_returned'
        : (publish
          ? (req.body?.correctionReason ? 'assessment_grade_corrected' : 'assessment_graded')
          : 'assessment_grading_saved'),
      reference: application._id,
      referenceModel: 'Application',
      sender: req.curriculumActor._id,
      senderModel: 'User'
    });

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

const recordPhysicalAssessment = async (req, res) => {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    const { lessonId, blockId, youthId } = req.params;
    const score = Number(req.body?.score);
    const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback : '';
    const evidence = typeof req.body?.evidence === 'string' ? req.body.evidence : '';
    if (!mongoose.isObjectIdOrHexString(youthId)
      || !mongoose.isObjectIdOrHexString(lessonId)
      || !mongoose.isObjectIdOrHexString(blockId)) {
      return error(res, 400, 'Invalid learner, lesson, or assessment ID.');
    }
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return error(res, 400, 'Score must be a number from 0 to 100.');
    }
    const lesson = (course.curriculum || []).flatMap((section) => section.lessons || [])
      .find((item) => item.id === lessonId);
    const block = (lesson?.contentBlocks || []).find((item) => item.id === blockId);
    if (!block || block.type !== 'assessment') {
      return error(res, 404, 'Assessment not found.');
    }
    const application = await Application.findOne({
      youth: youthId,
      course: course._id,
      status: 'accepted'
    });
    if (!application) return error(res, 404, 'Accepted learner application not found.');

    const submission = {
      lessonId,
      blockId,
      answers: [],
      writtenAnswer: '',
      comment: '',
      files: [],
      status: 'graded',
      attempt: 1,
      submissionMethod: 'instructor_recorded',
      score,
      maxMarks: Number.isFinite(block.content.maxMarks) ? block.content.maxMarks : 100,
      feedback: feedback.slice(0, 10000),
      evidence: evidence.slice(0, 10000),
      instructorRecordedAt: new Date(),
      gradedBy: req.curriculumActor._id,
      gradedAt: new Date(),
      gradePublished: req.body?.publish !== false,
      publishedAt: req.body?.publish !== false ? new Date() : null,
      submittedAt: new Date()
    };
    application.assessmentSubmissions.push(submission);
    await application.save();

    await notify({
      recipient: youthId,
      recipientModel: 'User',
      title: 'Physical assessment result recorded',
      message: `A result was recorded for ${block.content.title || 'your assessment'}.`,
      type: submission.gradePublished ? 'assessment_graded' : 'assessment_grading_saved',
      reference: application._id,
      referenceModel: 'Application',
      sender: req.curriculumActor._id,
      senderModel: 'User'
    });

    return success(res, 201, 'Physical assessment result recorded.', submission);
  } catch (err) {
    console.error('Unable to record physical assessment:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to record the physical assessment.');
  }
};

module.exports = { getAssessmentSubmissions, gradeAssessmentSubmission, recordPhysicalAssessment };
