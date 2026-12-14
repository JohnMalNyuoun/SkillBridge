import { useEffect, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import {
  getOrgCourses,
  getAssessmentSubmissions,
  gradeAssessmentSubmission
} from '../../services/courseService';
import useAuth from '../../hooks/useAuth';
import '../../pages/learning/learningWorkspace.css';

const InstructorAssessments = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    getOrgCourses()
      .then(async (response) => {
        const instructorId = String(user?._id || user?.id || '');
        const assigned = (response?.data || []).filter((course) => (
          ['organisation', 'org_admin'].includes(user?.role)
          || String(course.assignedInstructor?._id || course.assignedInstructor || '') === instructorId
        ));
        const groups = await Promise.all(assigned.map(async (course) => {
          try {
            const result = await getAssessmentSubmissions(course._id);
            return (result?.data || []).map((submission) => ({
              ...submission,
              courseId: course._id,
              courseTitle: course.title
            }));
          } catch {
            return [];
          }
        }));
        if (active) setSubmissions(groups.flat());
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load assessment submissions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  const grade = async (event, submission, publish) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSavingId(submission.id);
    setError('');
    setNotice('');
    try {
      await gradeAssessmentSubmission(submission.courseId, submission.id, {
        score: Number(form.get('score')),
        feedback: form.get('feedback'),
        publish,
        returnForRevision: form.get('action') === 'return'
      });
      setNotice(publish ? 'Grade published to the learner.' : 'Grading draft saved.');
    } catch (err) {
      setError(err?.response?.data?.message || 'The grade could not be saved.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Instructor workspace</p>
          <h1>Assessment submissions</h1>
          <p>Review assigned course submissions and save or publish learner results.</p>
        </header>
        {error && <p className="learning-alert" role="alert">{error}</p>}
        {notice && <p className="learning-preview-notice" role="status">{notice}</p>}
        {loading ? (
          <p>Loading submissions...</p>
        ) : submissions.length === 0 ? (
          <section className="learning-panel">
            <p className="learning-empty">No assessment submissions are pending.</p>
          </section>
        ) : (
          <div className="instructor-workspace">
            {submissions.map((submission) => (
              <section className="learning-panel" key={submission.id}>
                <p className="learning-eyebrow">{submission.courseTitle}</p>
                <h2>{submission.assessment?.title || 'Assessment'}</h2>
                <p><strong>{submission.youth?.fullName || 'Learner'}</strong> - Attempt {submission.attempt || 1}</p>
                <p className="learning-muted">
                  Submitted {submission.submittedAt ? new Date(submission.submittedAt).toLocaleString() : '—'}
                </p>
                <dl>
                  {(submission.answers || []).map((answer) => (
                    <div key={answer.questionId}>
                      <dt>{answer.questionId}</dt>
                      <dd>{String(answer.answer)}</dd>
                    </div>
                  ))}
                </dl>
                {submission.status === 'graded' && submission.gradePublished ? (
                  <p className="learning-preview-notice">
                    Published score: {submission.score ?? 0}/100
                  </p>
                ) : (
                  <form onSubmit={(event) => grade(event, submission, true)}>
                    <input type="hidden" name="action" value="publish" />
                    <label>
                      Score (0-100)
                      <input max="100" min="0" name="score" required type="number" defaultValue={submission.score ?? ''} />
                    </label>
                    <label>
                      Feedback
                      <textarea name="feedback" maxLength={10000} rows={4} defaultValue={submission.feedback || ''} />
                    </label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                      <button
                        className="learning-button learning-button--secondary"
                        disabled={savingId === submission.id}
                        onClick={(event) => {
                          event.preventDefault();
                          const form = event.currentTarget.form;
                          if (form) form.elements.action.value = 'draft';
                          void grade(event, submission, false);
                        }}
                        type="button"
                      >
                        Save draft
                      </button>
                      <button className="learning-button" disabled={savingId === submission.id} type="submit">
                        {savingId === submission.id ? 'Publishing...' : 'Publish grade'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default InstructorAssessments;
