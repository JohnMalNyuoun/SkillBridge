import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useYouthCourseSummaryQuery from '../../hooks/useYouthCourseSummaryQuery';
import '../learning/learningWorkspace.css';

const MyCourses = () => {
  const coursesQuery = useYouthCourseSummaryQuery();
  const courses = coursesQuery.data?.courses || [];
  const loading = coursesQuery.isPending;
  const error = coursesQuery.isError
    ? coursesQuery.error?.response?.data?.message || coursesQuery.error?.message
      || 'Unable to load your courses.'
    : '';
  const partialErrors = (coursesQuery.data?.sectionErrors || [])
    .map((section) => section.message);

  return (
    <div className="fh-page">
      <Navbar />
      <main className="fh-container">
        <h1 style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 800 }}>
          My Courses
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
          Courses you have been accepted into.
        </p>
        <nav className="learning-quick-links" aria-label="Learning tools">
          <Link className="learning-button learning-button--secondary" to="/learning/attendance">Attendance</Link>
          <Link className="learning-button learning-button--secondary" to="/learning/assessments">Assessments</Link>
          <Link className="learning-button learning-button--secondary" to="/learning/certificates">Certificates</Link>
        </nav>
        {error && <p role="alert" style={{ color: 'var(--danger-text)' }}>{error}</p>}
        {partialErrors.length > 0 && (
          <div role="status" style={{ color: 'var(--danger-text)' }}>
            {partialErrors.map((message) => <p key={message}>{message}</p>)}
          </div>
        )}
        {loading ? (
          <Loader />
        ) : !error && courses.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>Accepted courses will appear here.</p>
        ) : null}
        <div style={{ display: 'grid', gap: '12px' }}>
          {courses.map((course) => (
            <article
              key={course.courseId}
              className="learning-enrolled-card"
            >
              <div>
                <h2 style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 800 }}>
                  {course.title}
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
                  {course.organisationName || 'Course'}
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '6px' }}>
                  {course.progress.completedLessons} of {course.progress.totalLessons} lessons completed
                </p>
                <progress
                  max="100"
                  value={course.progress.percent}
                  aria-label={`${course.title} progress`}
                  style={{ width: '220px', maxWidth: '100%', height: '8px', accentColor: 'var(--color-teal)', marginTop: '6px' }}
                />
              </div>
              <Link className="learning-button" to={`/courses/${course.courseId}/classroom`}>
                Continue learning
              </Link>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
};

export default MyCourses;
