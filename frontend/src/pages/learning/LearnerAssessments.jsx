import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { getLearnerGradebook } from '../../services/courseService';
import './learningWorkspace.css';

const LearnerAssessments = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getLearnerGradebook()
      .then((response) => {
        if (active) setCourses(Array.isArray(response?.data) ? response.data : []);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load your assessments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Learner dashboard</p>
          <h1>Assessments and Gradebook</h1>
          <p>Published results and submission statuses for your enrolled courses.</p>
        </header>
        {error && <p className="learning-alert" role="alert">{error}</p>}
        {loading ? (
          <p>Loading gradebook...</p>
        ) : courses.length === 0 ? (
          <section className="learning-panel">
            <h2>Available assessments</h2>
            <p className="learning-empty">No enrolled course assessments are available.</p>
            <Link className="learning-button learning-button--secondary" to="/my-courses">Return to My Courses</Link>
          </section>
        ) : courses.map((course) => (
          <section className="learning-panel" key={course.id} style={{ marginBottom: '16px' }}>
            <h2>{course.title}</h2>
            {course.assessments.length === 0 ? (
              <p className="learning-empty">No assessments have been configured for this course.</p>
            ) : (
              <div className="learning-table-wrap">
                <table className="learning-table">
                  <thead>
                    <tr>
                      <th scope="col">Assessment</th>
                      <th scope="col">Score</th>
                      <th scope="col">Status</th>
                      <th scope="col">Grading date</th>
                      <th scope="col">Feedback</th>
                    </tr>
                  </thead>
                  <tbody>
                    {course.assessments.map((assessment) => (
                      <tr key={assessment.id}>
                        <td>{assessment.title}</td>
                        <td>{assessment.score === null ? 'Pending' : `${assessment.score}/${assessment.maxMarks} (${assessment.percentage ?? 0}%)`}</td>
                        <td><span className="learning-status-tag">{assessment.status}</span></td>
                        <td>{assessment.gradingDate ? new Date(assessment.gradingDate).toLocaleDateString() : '—'}</td>
                        <td>{assessment.feedback || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </main>
    </div>
  );
};

export default LearnerAssessments;
