const Application = require('../../models/Application');
const Course = require('../../models/course');
const mongoose = require('mongoose');
const { success, error } = require('../../utils/apiResponse');
const { notify } = require('../../services/notificationService');

const isValidAnswer = (answer) => (
  (typeof answer === 'string' && answer.length <= 10000)
  || (Array.isArray(answer) && answer.length <= 100
    && answer.every((item) => typeof item === 'string' && item.length <= 1000))
);

const answersMatch = (answer, expected) => {
  if (Array.isArray(expected) && Array.isArray(answer)) {
    const normalize = (value) => String(value).trim().toLowerCase();
    const left = [...answer].map(normalize).sort();
    const right = [...expected].map(normalize).sort();
    return JSON.stringify(left) === JSON.stringify(right);
  }
  if (typeof expected === 'boolean') return typeof answer === 'string'
    && answer.trim().toLowerCase() === String(expected);
  if (typeof answer !== 'string') return false;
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

    const course = await Course.findById(courseId).select('curriculum organisation assignedInstructor');
    if (!course) return error(res, 404, 'Course not found.');
    const lesson = (course.curriculum || [])
      .flatMap((section) => section.lessons || [])
      .find((item) => item.id === lessonId);
    if (!lesson) return error(res, 404, 'Lesson not found in this course.');
    const block = (lesson.contentBlocks || []).find((item) => (
      item.id === blockId && item.type === 'assessment'
    ));
    if (!block) return error(res, 404, 'Assessment not found in this lesson.');

    const questions = block.content.questions || [];
    const existingAttempts = application.assessmentSubmissions.filter((submission) => (
      submission.lessonId === lessonId && submission.blockId === blockId
    ));
    const lastAttempt = existingAttempts.sort((left, right) => right.attempt - left.attempt)[0];
    if (lastAttempt && ['submitted', 'under_review', 'graded'].includes(lastAttempt.status) && req.body?.submit !== false) {
      const allowedAttempts = Number.isInteger(block.content.attempts) ? block.content.attempts : 1;
      if (existingAttempts.length >= allowedAttempts) {
        return error(res, 409, 'The maximum number of attempts has been reached.');
      }
      if (lastAttempt.status === 'graded') {
        return error(res, 409, 'A graded result cannot be resubmitted unless a revision is permitted.');
      }
    }

    const isDraft = req.body?.submit === false;
    const suppliedAnswers = req.body?.answers;
    if (!isDraft && (
      !Array.isArray(suppliedAnswers)
      || (block.content.kind !== 'assignment' && suppliedAnswers.length !== questions.length)
    )) {
      return error(res, 400, 'Submit one answer for every assessment question.');
    }

    const questionById = new Map(questions.map((question) => [question.id, question]));
    const seenQuestionIds = new Set();
    const normalizedAnswers = [];
    for (const item of (Array.isArray(suppliedAnswers) ? suppliedAnswers : [])) {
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

    if (!isDraft && block.content.dueDate) {
      const dueDate = new Date(block.content.dueDate);
      if (!Number.isNaN(dueDate.getTime()) && dueDate < new Date()
        && block.content.lateSubmissionPolicy === 'not_allowed') {
        return error(res, 400, 'The submission deadline has passed.');
      }
    }

    const writtenAnswer = typeof req.body?.writtenAnswer === 'string'
      ? req.body.writtenAnswer.slice(0, 50000)
      : '';
    const comment = typeof req.body?.comment === 'string'
      ? req.body.comment.slice(0, 10000)
      : '';
    const files = Array.isArray(req.body?.files)
      ? req.body.files.slice(0, 20).filter((file) => (
        file && typeof file.name === 'string' && typeof file.mimeType === 'string'
        && typeof file.url === 'string'
      )).map((file) => ({
        name: file.name.slice(0, 120),
        mimeType: file.mimeType.slice(0, 120),
        sizeBytes: Number.isFinite(Number(file.sizeBytes)) ? Number(file.sizeBytes) : 0,
        url: file.url.slice(0, 2048),
        assetKey: typeof file.assetKey === 'string' ? file.assetKey.slice(0, 512) : undefined
      }))
      : [];

    if (!isDraft && block.content.kind === 'assignment' && !writtenAnswer.trim() && files.length === 0) {
      return error(res, 400, 'Provide a written answer or an attachment before submitting.');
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

    const attempt = existingAttempts.reduce(
      (highest, submission) => Math.max(highest, Number(submission.attempt) || 1),
      0
    ) + (isDraft ? 0 : 1);
    const submission = {
      lessonId,
      blockId,
      answers: normalizedAnswers,
      writtenAnswer,
      comment,
      files,
      attempt: Math.max(attempt, 1),
      submissionMethod: 'digital',
      status: isDraft ? 'draft' : (canAutoGrade ? 'graded' : 'submitted'),
      ...(score === undefined ? {} : { score, gradedAt: new Date() }),
      maxMarks: Number.isFinite(block.content.maxMarks) ? block.content.maxMarks : undefined,
      submittedAt: new Date()
    };
    if (isDraft) {
      const draftIndex = application.assessmentSubmissions.findIndex((item) => (
        item.lessonId === lessonId && item.blockId === blockId && item.status === 'draft'
      ));
      if (draftIndex >= 0) application.assessmentSubmissions[draftIndex] = submission;
      else application.assessmentSubmissions.push(submission);
    } else {
      application.assessmentSubmissions = application.assessmentSubmissions.filter((item) => !(
        item.lessonId === lessonId && item.blockId === blockId && item.status === 'draft'
      ));
      application.assessmentSubmissions.push(submission);
    }
    application.learningProgress = application.learningProgress || { completedLessons: [] };
    application.learningProgress.currentLessonId = lessonId;
    application.learningProgress.lastAccessedAt = new Date();
    application.learningProgress.updatedAt = new Date();
    await application.save();

    const savedSubmission = application.assessmentSubmissions[
      application.assessmentSubmissions.length - 1
    ];
    if (canAutoGrade && !isDraft) {
      savedSubmission.gradePublished = true;
      savedSubmission.publishedAt = new Date();
      await application.save();
    }
    if (!isDraft) {
      const instructorId = course.assignedInstructor || course.organisation;
      if (instructorId) {
        await notify({
          recipient: instructorId,
          recipientModel: course.assignedInstructor ? 'User' : 'Organisation',
          title: 'New assessment submission',
          message: `A learner submitted ${block.content.title || 'an assessment'}.`,
          type: 'assessment_submitted',
          reference: application._id,
          referenceModel: 'Application',
          sender: req.user.id,
          senderModel: 'User'
        });
      }
    }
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

const getLearnerAssessments = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.courseId)) {
      return error(res, 400, 'Invalid course ID.');
    }
    const application = await Application.findOne({
      youth: req.user.id,
      course: req.params.courseId,
      status: 'accepted'
    });
    if (!application) return error(res, 403, 'Accepted course application required.');

    const course = await Course.findById(req.params.courseId).select('title curriculum');
    if (!course) return error(res, 404, 'Course not found.');

    const assessments = [];
    for (const section of course.curriculum || []) {
      for (const lesson of section.lessons || []) {
        for (const block of lesson.contentBlocks || []) {
          if (block.type !== 'assessment') continue;
          const attempts = (application.assessmentSubmissions || []).filter((submission) => (
            submission.lessonId === lesson.id && submission.blockId === block.id
              && submission.status !== 'draft'
          ));
          const latest = attempts.sort((left, right) => (
            new Date(right.submittedAt).getTime() - new Date(left.submittedAt).getTime()
          ))[0];
          const published = latest && latest.gradePublished;
          const overdue = block.content.dueDate
            && new Date(block.content.dueDate) < new Date()
            && !latest;
          assessments.push({
            id: block.id,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            moduleTitle: section.title,
            title: block.content.title || 'Assessment',
            kind: block.content.kind || 'quiz',
            maxMarks: block.content.maxMarks || 100,
            passingMarks: block.content.passingMarks,
            dueDate: block.content.dueDate || null,
            attemptsAllowed: block.content.attempts || 1,
            attemptsUsed: attempts.length,
            status: overdue ? 'overdue' : (latest?.status || 'not_started'),
            submission: latest ? {
              id: latest.id,
              attempt: latest.attempt,
              submittedAt: latest.submittedAt,
              status: latest.status
            } : null,
            result: published ? {
              score: latest.score,
              feedback: latest.feedback || '',
              rubricResults: latest.rubricResults || [],
              publishedAt: latest.publishedAt,
              percentage: latest.maxMarks
                ? Math.round((Number(latest.score) / Number(latest.maxMarks)) * 100)
                : latest.score
            } : null
          });
        }
      }
    }
    return success(res, 200, 'Learner assessments fetched.', {
      course: { id: course._id, title: course.title },
      assessments
    });
  } catch (err) {
    console.error('Unable to load learner assessments:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to load learner assessments.');
  }
};

const getLearnerGradebook = async (req, res) => {
  try {
    const applications = await Application.find({
      youth: req.user.id,
      status: 'accepted'
    }).select('course assessmentSubmissions').populate('course', 'title curriculum');

    const courses = applications
      .filter((application) => application.course)
      .map((application) => {
        const assessments = [];
        for (const section of application.course.curriculum || []) {
          for (const lesson of section.lessons || []) {
            for (const block of lesson.contentBlocks || []) {
              if (block.type !== 'assessment') continue;
              const publishedAttempts = (application.assessmentSubmissions || []).filter((submission) => (
                submission.lessonId === lesson.id
                  && submission.blockId === block.id
                  && submission.gradePublished
              ));
              const latest = publishedAttempts.sort((left, right) => (
                new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime()
              ))[0];
              assessments.push({
                id: block.id,
                title: block.content.title || 'Assessment',
                kind: block.content.kind || 'quiz',
                maxMarks: block.content.maxMarks || 100,
                score: latest?.score ?? null,
                percentage: latest
                  ? (latest.maxMarks
                    ? Math.round((Number(latest.score) / Number(latest.maxMarks)) * 100)
                    : latest.score)
                  : null,
                status: latest ? 'Graded' : 'Pending',
                submittedAt: latest?.submittedAt || null,
                gradingDate: latest?.publishedAt || null,
                feedback: latest?.feedback || ''
              });
            }
          }
        }
        return {
          id: application.course._id,
          title: application.course.title,
          assessments
        };
      });
    return success(res, 200, 'Learner gradebook fetched.', courses);
  } catch (err) {
    console.error('Unable to load learner gradebook:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to load learner gradebook.');
  }
};

module.exports = { submitAssessment, getLearnerAssessments, getLearnerGradebook };
