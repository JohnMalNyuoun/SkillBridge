import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getOrgCourses } from '../../services/courseService';
import useAuth from '../../hooks/useAuth';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../../utils/constants';
import '../../pages/learning/learningWorkspace.css';

const getId = (value) => String(value?._id || value || '');
const courseSections = (course) => Array.isArray(course.curriculum) ? course.curriculum : [];
const lessonCount = (course) => courseSections(course)
  .reduce((count, section) => count + (Array.isArray(section.lessons) ? section.lessons.length : 0), 0);

const InstructorDashboard = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('');

  useEffect(() => {
    let active = true;
    getOrgCourses()
      .then((response) => {
        if (!active) return;
        const instructorId = getId(user?._id || user?.id);
        const assignedCourses = (response?.data || []).filter(
          (course) => getId(course.assignedInstructor) === instructorId
        );
        setCourses(assignedCourses);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load courses assigned to your account.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const visibleCourses = useMemo(() => {
    const search = query.trim().toLowerCase();
    return courses.filter((course) => (
      (!search || `${course.title || ''} ${course.description || ''}`.toLowerCase().includes(search))
      && (!category || course.category === category)
      && (!deliveryMode || course.deliveryMode === deliveryMode)
    ));
  }, [category, courses, deliveryMode, query]);

  if (loading) return <Loader />;

  const sectionsCount = courses.reduce((count, course) => count + courseSections(course).length, 0);
  const lessonsTotal = courses.reduce((count, course) => count + lessonCount(course), 0);
  const activeCourses = courses.filter((course) => course.status === 'published').length;
  const categoryLabel = (value) => COURSE_CATEGORIES.find((item) => item.value === value)?.label || value || '—';
  const modeLabel = (value) => DELIVERY_MODES.find((item) => item.value === value)?.label || value || '—';

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Staff workspace</p>
          <h1>Instructor dashboard</h1>
          <p>
            Showing only courses assigned to your staff account. Curriculum changes remain protected by server-side course assignment checks.
          </p>
        </header>

        <section className="instructor-summary-cards" aria-label="Instructor summary">
          <article className="instructor-summary-card">
            <span>Learner registrations</span>
            <strong>Unavailable</strong>
            <small>No instructor-scoped enrollment data is available.</small>
          </article>
          <article className="instructor-summary-card">
            <span>Active assigned courses</span>
            <strong>{activeCourses}</strong>
          </article>
          <article className="instructor-summary-card">
            <span>Learning outcomes</span>
            <strong>Unavailable</strong>
            <small>Instructor-scoped completion reporting is not connected.</small>
          </article>
        </section>

        <section className="learning-controls" aria-label="Filter assigned courses">
          <label>
            Search courses
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title or description"
            />
          </label>
          <label>
            Category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {COURSE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>
            Delivery mode
            <select value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)}>
              <option value="">All modes</option>
              {DELIVERY_MODES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
        </section>

        {error && <div className="learning-alert" role="alert">{error}</div>}

        <div className="instructor-workspace">
          <section className="learning-panel" aria-labelledby="curriculum-structure-title">
            <h2 id="curriculum-structure-title">Curriculum structure</h2>
            <p className="learning-muted">Content totals for courses assigned to you; not learner completion data.</p>
            <div className="instructor-funnel-step">
              <strong>{courses.length}</strong>
              <span>Assigned courses</span>
            </div>
            <div className="instructor-funnel-step">
              <strong>{sectionsCount}</strong>
              <span>Curriculum sections</span>
            </div>
            <div className="instructor-funnel-step">
              <strong>{lessonsTotal}</strong>
              <span>Lessons available</span>
            </div>
            <div className="learning-preview-card" style={{ marginTop: '16px' }}>
              <h3>Class scheduling</h3>
              <p>Scheduling is a local preview only; it is not saved to the platform.</p>
              <Link className="learning-button" to="/instructor/classes">Open class schedule preview</Link>
            </div>
            <div className="learning-preview-card" style={{ marginTop: '12px' }}>
              <h3>Assessments</h3>
              <p>Assessment authoring is a local preview and is not connected to learner delivery or results.</p>
              <Link className="learning-button learning-button--secondary" to="/instructor/assessments">Open assessment preview</Link>
            </div>
          </section>

          <section className="learning-panel" aria-labelledby="assigned-courses-title">
            <h2 id="assigned-courses-title">Assigned courses</h2>
            {visibleCourses.length === 0 ? (
              <p className="learning-empty">
                {courses.length
                  ? 'No assigned courses match these filters.'
                  : 'No courses are currently assigned to this staff account.'}
              </p>
            ) : (
              <div className="learning-table-wrap">
                <table className="learning-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Category</th>
                      <th scope="col">Delivery</th>
                      <th scope="col">Status</th>
                      <th scope="col">Curriculum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCourses.map((course) => (
                      <tr key={course._id}>
                        <td><Link to={`/org/courses/${course._id}`}>{course.title}</Link></td>
                        <td>{categoryLabel(course.category)}</td>
                        <td>{modeLabel(course.deliveryMode)}</td>
                        <td><span className="learning-status-tag">{course.status || 'unknown'}</span></td>
                        <td>{courseSections(course).length} sections · {lessonCount(course)} lessons</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default InstructorDashboard;
