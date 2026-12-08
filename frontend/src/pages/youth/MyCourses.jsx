import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getMyApplications } from '../../services/applicationService';
import { getCourseClassroom } from '../../services/courseService';
import '../learning/learningWorkspace.css';

const MyCourses = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const response = await getMyApplications();
        const enrolledCourses = new Map();
        (response.data || []).forEach((application) => {
          if (application.status !== 'accepted') return;
          const course = application.course;
          if (course?._id && !enrolledCourses.has(String(course._id))) {
            enrolledCourses.set(String(course._id), {
              ...course,
              organisation: application.organisation
            });
          }
        });
        const enrolled = [...enrolledCourses.values()];
        const progressResults = await Promise.allSettled(
          enrolled.map((course) => getCourseClassroom(course._id))
        );
        const progressByCourse = new Map();
        progressResults.forEach((result, index) => {
          if (result.status !== 'fulfilled') return;
          const classroom = result.value?.data;
          if (!classroom?.course) return;
          const lessons = (classroom.course.curriculum || []).reduce(
            (total, section) => total + (section.lessons?.length || 0),
            0
          );
          const completed = classroom.learningProgress?.completedLessons?.length || 0;
          progressByCourse.set(String(enrolled[index]._id), {
            completed,
            lessons,
            percent: lessons ? Math.round((completed / lessons) * 100) : 0
          });
        });
        setCourses(enrolled.map((course) => ({
          ...course,
          progress: progressByCourse.get(String(course._id)) || { completed: 0, lessons: 0, percent: 0 }
        })));
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load your courses.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  if (loading) return <Loader />;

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
        {!error && courses.length === 0 && (
          <p style={{ color: 'var(--text-secondary)' }}>Accepted courses will appear here.</p>
        )}
        <div style={{ display: 'grid', gap: '12px' }}>
          {courses.map((course) => (
            <article
              key={course._id}
              className="learning-enrolled-card"
            >
              <div>
                <h2 style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 800 }}>
                  {course.title}
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
                  {course.organisation?.name || 'Course'}
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '6px' }}>
                  {course.progress.completed} of {course.progress.lessons} lessons completed
                </p>
                <progress
                  max="100"
                  value={course.progress.percent}
                  aria-label={`${course.title} progress`}
                  style={{ width: '220px', maxWidth: '100%', height: '8px', accentColor: 'var(--color-teal)', marginTop: '6px' }}
                />
              </div>
              <Link className="learning-button" to={`/courses/${course._id}/classroom`}>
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
