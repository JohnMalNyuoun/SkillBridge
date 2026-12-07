import { useEffect, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useAuth from '../../hooks/useAuth';
import { getOrgCourses } from '../../services/courseService';
import {
  createDemoSession,
  deleteDemoSession,
  getDemoSessions,
  isLearningDemoMode,
  updateDemoSession
} from '../../mocks/learningPreviewAdapter';
import '../../pages/learning/learningWorkspace.css';

const emptyForm = { courseId: '', title: '', startsAt: '', location: '' };
const getId = (value) => String(value?._id || value || '');

const InstructorClasses = () => {
  const { user } = useAuth();
  const instructorId = getId(user?._id || user?.id);
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const previewEnabled = isLearningDemoMode();

  useEffect(() => {
    let active = true;
    Promise.all([getOrgCourses(), getDemoSessions(instructorId)])
      .then(([response, demoSessions]) => {
        if (!active) return;
        setCourses((response?.data || []).filter(
          (course) => getId(course.assignedInstructor) === instructorId
        ));
        setSessions(demoSessions);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || err.message || 'Unable to load the class schedule preview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [instructorId]);

  const changeField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (editingId) {
        await updateDemoSession(instructorId, editingId, form);
        setNotice('Preview session updated locally. It was not saved to SkillBridge.');
      } else {
        await createDemoSession(instructorId, form);
        setNotice('Preview session created locally. It was not saved to SkillBridge.');
      }
      setSessions(await getDemoSessions(instructorId));
      setForm(emptyForm);
      setEditingId('');
    } catch (err) {
      setError(err.message || 'Unable to update the preview schedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (session) => {
    setForm({
      courseId: session.courseId,
      title: session.title,
      startsAt: session.startsAt,
      location: session.location
    });
    setEditingId(session.id);
    setNotice('');
  };

  const handleDelete = async (sessionId) => {
    if (!window.confirm('Remove this local preview session?')) return;
    setError('');
    setNotice('');
    try {
      await deleteDemoSession(instructorId, sessionId);
      setSessions(await getDemoSessions(instructorId));
      if (editingId === sessionId) {
        setEditingId('');
        setForm(emptyForm);
      }
      setNotice('Preview session removed locally. No platform schedule was changed.');
    } catch (err) {
      setError(err.message || 'Unable to remove the preview session.');
    }
  };

  if (loading) return <Loader />;

  const courseTitle = (courseId) => courses.find((course) => String(course._id) === String(courseId))?.title || 'Assigned course';

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Instructor workspace</p>
          <h1>Class schedule</h1>
          <p>Create and edit a local interface preview. There is no class-session API yet, so changes never reach the server.</p>
        </header>

        <aside className="learning-preview-notice" role="note">
          Preview only — schedules are held in memory for this running app, reset on refresh, and are not visible to learners or organisations.
        </aside>
        {error && <div className="learning-alert" role="alert">{error}</div>}
        {notice && <p className="learning-preview-notice" role="status">{notice}</p>}

        <div className="instructor-workspace">
          <section className="learning-panel">
            <h2>{editingId ? 'Edit preview session' : 'Add preview session'}</h2>
            {courses.length === 0 && (
              <p className="learning-empty">A preview session requires a course assigned to your account.</p>
            )}
            <form className="learning-form" onSubmit={handleSubmit}>
              <label>
                Course
                <select
                  name="courseId"
                  required
                  value={form.courseId}
                  onChange={changeField}
                  disabled={!previewEnabled || courses.length === 0}
                >
                  <option value="">Select an assigned course</option>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>{course.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Session title
                <input
                  name="title"
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={changeField}
                  disabled={!previewEnabled}
                />
              </label>
              <label>
                Date and time
                <input
                  name="startsAt"
                  required
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={changeField}
                  disabled={!previewEnabled}
                />
              </label>
              <label>
                Location or meeting details
                <input
                  name="location"
                  required
                  maxLength={160}
                  value={form.location}
                  onChange={changeField}
                  disabled={!previewEnabled}
                />
              </label>
              <div className="learning-actions">
                <button className="learning-button" disabled={!previewEnabled || busy || courses.length === 0} type="submit">
                  {busy ? 'Updating…' : editingId ? 'Update preview' : 'Add preview'}
                </button>
                {editingId && (
                  <button
                    className="learning-button learning-button--secondary"
                    onClick={() => { setEditingId(''); setForm(emptyForm); }}
                    type="button"
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="learning-panel">
            <h2>Preview sessions</h2>
            {sessions.length === 0 ? (
              <p className="learning-empty">No preview sessions in this browser session.</p>
            ) : (
              <div className="learning-table-wrap">
                <table className="learning-table">
                  <thead>
                    <tr>
                      <th scope="col">Session</th>
                      <th scope="col">Course</th>
                      <th scope="col">Date and time</th>
                      <th scope="col">Location</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((session) => (
                      <tr key={session.id}>
                        <td>{session.title}</td>
                        <td>{courseTitle(session.courseId)}</td>
                        <td>{new Date(session.startsAt).toLocaleString()}</td>
                        <td>{session.location}</td>
                        <td>
                          <div className="learning-actions">
                            <button className="learning-text-button" onClick={() => handleEdit(session)} type="button">Edit</button>
                            <button className="learning-text-button learning-text-button--danger" onClick={() => handleDelete(session.id)} type="button">Remove</button>
                          </div>
                        </td>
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

export default InstructorClasses;
