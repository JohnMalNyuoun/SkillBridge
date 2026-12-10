import { useCallback, useEffect, useState } from 'react';
import {
  getAssessmentSubmissions,
  gradeAssessmentSubmission
} from '../services/courseService';
import './CourseAssessmentReview.css';

const CourseAssessmentReview = ({ courseId }) => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savingId, setSavingId] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const response = await getAssessmentSubmissions(courseId);
      setSubmissions(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Assessment submissions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const grade = async (event, submission) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const score = formData.get('score');
    const feedback = formData.get('feedback');
    setSavingId(submission.id);
    setError('');
    setNotice('');
    try {
      const response = await gradeAssessmentSubmission(courseId, submission.id, {
        score: Number(score),
        feedback
      });
      setSubmissions((current) => current.map((item) => (
        item.id === submission.id
          ? { ...item, ...response.data }
          : item
      )));
      setNotice('Assessment has been graded.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Assessment could not be graded.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <section className="assessment-review" aria-labelledby="assessment-review-heading">
      <div className="assessment-review__header">
        <div>
          <h2 id="assessment-review-heading">Assessment submissions</h2>
          <p>Review learner responses and grade assignments that require manual review.</p>
        </div>
        <button className="curriculum-button" disabled={loading} onClick={refresh} type="button">
          Refresh
        </button>
      </div>
      {error && <p className="assessment-review__error" role="alert">{error}</p>}
      {notice && <p className="assessment-review__notice" role="status">{notice}</p>}
      {loading ? (
        <p>Loading submissions...</p>
      ) : submissions.length === 0 ? (
        <p className="assessment-review__empty">No assessment submissions yet.</p>
      ) : (
        <div className="assessment-review__list">
          {submissions.map((submission) => {
            const questions = new Map(
              (submission.assessment?.questions || []).map((question) => [question.id, question])
            );
            return (
              <article className="assessment-review__item" key={submission.id}>
                <header>
                  <div>
                    <h3>{submission.assessment?.title || 'Assessment'}</h3>
                    <p>
                      {submission.youth?.fullName || 'Learner'} - {submission.assessment?.lessonTitle || 'Lesson'}
                    </p>
                  </div>
                  <span className={`assessment-review__status assessment-review__status--${submission.status}`}>
                    {submission.status}
                  </span>
                </header>
                <dl>
                  {(submission.answers || []).map((answer) => (
                    <div key={answer.questionId}>
                      <dt>{questions.get(answer.questionId)?.prompt || 'Response'}</dt>
                      <dd>{answer.answer}</dd>
                    </div>
                  ))}
                </dl>
                {submission.status === 'graded' ? (
                  <p className="assessment-review__grade">
                    Score: {submission.score ?? 0}%{submission.feedback ? ` - ${submission.feedback}` : ''}
                  </p>
                ) : (
                  <form className="assessment-review__form" onSubmit={(event) => grade(event, submission)}>
                    <label>
                      Score (0-100)
                      <input max="100" min="0" name="score" required type="number" />
                    </label>
                    <label>
                      Feedback
                      <textarea maxLength={10000} name="feedback" rows={3} />
                    </label>
                    <button
                      className="curriculum-button curriculum-button--primary"
                      disabled={savingId === submission.id}
                      type="submit"
                    >
                      {savingId === submission.id ? 'Saving...' : 'Save grade'}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default CourseAssessmentReview;
