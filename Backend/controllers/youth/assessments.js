const Application = require('../../models/Application');
const Course = require('../../models/course');
const mongoose = require('mongoose');
const { success, error } = require('../../utils/apiResponse');

const isValidAnswer = (answer) => (
  typeof answer === 'string'
  && answer.length <= 10000
);

const answersMatch = (answer, expected) => {
  if (typeof expected === 'boolean') return answer.trim().toLowerCase() === String(expected);
  return answer.trim().toLowerCase() === String(expected).trim().toLowerCase();
};

const submitAssessment = async (req, res) => {
  try {
    const { courseId, lessonId, blockId } = req.params;
    if (
      !mongoose.isObjectIdOrHexString(courseId)
      || !mongoose.isObjectIdOrHexString(lessonId)
      || !mongoose.isObjectIdOrHexString(blockId)
    ) {
      return error(res, 400, 'Invalid course, lesson, or assessment ID.');
    }

    const application = await Application.findOne({
      youth: req.user.id,
      course: courseId,
      status: 'accepted'
    });
    if (!application) return error(res, 403, 'Accepted course application required.');

    const course = await Course.findById(courseId).select('curriculum');
    if (!course) return error(res, 404, 'Course not found.');
    const lesson = (course.curriculum || [])
      .flatMap((section) => section.lessons || [])
      .find((item) => item.id === lessonId);
    if (!lesson) return error(res, 404, 'Lesson not found in this course.');
    const block = (lesson.contentBlocks || []).find((item) => (
      item.id === blockId && item.type === 'assessment'
    ));
    if (!block) return error(res, 404, 'Assessment not found in this lesson.');

    if (application.assessmentSubmissions.some((submission) => (
      submission.lessonId === lessonId && submission.blockId === blockId
    ))) {
      return error(res, 409, 'A submission already exists for this assessment.');
    }

    const questions = block.content.questions || [];
    const suppliedAnswers = req.body?.answers;
    if (!Array.isArray(suppliedAnswers) || suppliedAnswers.length !== questions.length) {
      return error(res, 400, 'Submit one answer for every assessment question.');
    }

    const questionById = new Map(questions.map((question) => [question.id, question]));
    const seenQuestionIds = new Set();
    const normalizedAnswers = [];
    for (const item of suppliedAnswers) {
      if (
        !item
        || typeof item.questionId !== 'string'
        || !questionById.has(item.questionId)
        || seenQuestionIds.has(item.questionId)
        || !isValidAnswer(item.answer)
      ) {
        return error(res, 400, 'Assessment answers contain an invalid question or answer.');
      }
      seenQuestionIds.add(item.questionId);
      normalizedAnswers.push({ questionId: item.questionId, answer: item.answer });
    }

    const canAutoGrade = block.content.kind !== 'assignment'
      && questions.length > 0
      && questions.every((question) => question.correctAnswer !== undefined);
    let score;
    if (canAutoGrade) {
      const pointsTotal = questions.reduce((sum, question) => (
        sum + (Number.isFinite(question.points) && question.points > 0 ? question.points : 1)
      ), 0);
      const pointsEarned = questions.reduce((sum, question) => {
        const answer = normalizedAnswers.find((item) => item.questionId === question.id);
        const points = Number.isFinite(question.points) && question.points > 0 ? question.points : 1;
        return sum + (answersMatch(answer.answer, question.correctAnswer) ? points : 0);
      }, 0);
      score = Math.round((pointsEarned / pointsTotal) * 100);
    }

    const submission = {
      lessonId,
      blockId,
      answers: normalizedAnswers,
      status: canAutoGrade ? 'graded' : 'submitted',
      ...(score === undefined ? {} : { score, gradedAt: new Date() }),
      submittedAt: new Date()
    };
    application.assessmentSubmissions.push(submission);
    application.learningProgress = application.learningProgress || { completedLessons: [] };
    application.learningProgress.currentLessonId = lessonId;
    application.learningProgress.lastAccessedAt = new Date();
    application.learningProgress.updatedAt = new Date();
    await application.save();

    const savedSubmission = application.assessmentSubmissions[
      application.assessmentSubmissions.length - 1
    ];
    return success(res, 201, 'Assessment submission saved.', {
      id: savedSubmission.id,
      status: savedSubmission.status,
      score: savedSubmission.score ?? null,
      feedback: savedSubmission.feedback || '',
      submittedAt: savedSubmission.submittedAt
    });
  } catch (err) {
    console.error('Unable to submit assessment:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to save the assessment submission.');
  }
};

module.exports = { submitAssessment };
