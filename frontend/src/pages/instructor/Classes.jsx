import { useEffect, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useAuth from '../../hooks/useAuth';
import { getOrgCourses } from '../../services/courseService';
import {
  createCourseSession,
  generateSessionAttendanceCode,
  getCourseSessions,
  getSessionAttendance,
  updateCourseSession
} from '../../services/lifecycleService';
import '../../pages/learning/learningWorkspace.css';

const emptyForm = {
  courseId: '',
  title: '',
  deliveryType: 'physical',
  startAt: '',
  endAt: '',
  venue: '',
  description: ''
};

const getId = (value) => String(value?._id || value || '');

const InstructorClasses = () => {
  const { user } = useAuth();
  const instructorId = getId(user?._id || user?.id);
  const [courses, setCourses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    getOrgCourses()
      .then(async (response) => {
        if (!active) return;
        const assigned = (response?.data || []).filter((course) => (
          getId(course.assignedInstructor) === instructorId
          || user?.role === 'organisation'
          || user?.role === 'org_admin'
        ));
        setCourses(assigned);
        const courseResults = await Promise.allSettled(
          assigned.map((course) => getCourseSessions(course._id))
        );
        if (!active) return;
        setSessions(courseResults.flatMap((result, index) => (
          result.status === 'fulfilled'
            ? (result.value.data || []).map((session) => ({ ...session, courseTitle: assigned[index].title }))
            : []
        )));
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Unable to load course sessions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [instructorId, user?.role]);

  const changeField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const refreshSessions = async (courseId) => {
    const response = await getCourseSessions(courseId);
    const course = courses.find((item) => item._id === courseId);
    setSessions((current) => [
      ...current.filter((session) => String(session.course) !== String(courseId)),
      ...(response.data || []).map((session) => ({ ...session, courseTitle: course?.title }))
    ]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!form.courseId) throw new Error('Select an assigned course.');
      if (editingId) {
        await updateCourseSession(form.courseId, editingId, form);
        setNotice('Session updated.');
      } else {
        await createCourseSession(form.courseId, form);
        setNotice('Session created and accepted learners were notified.');
      }
      await refreshSessions(form.courseId);
      setForm(emptyForm);
      setEditingId('');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Unable to save the session.');
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (session) => {
    setForm({
      courseId: String(session.course),
      title: session.title,
      deliveryType: session.deliveryType,
      startAt: String(session.startAt).slice(0, 16),
      endAt: String(session.endAt).slice(0, 16),
      venue: session.venue || '',
      description: session.description || ''
    });
    setEditingId(session._id);
  };

  const handleGenerateCode = async (session) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await generateSessionAttendanceCode(String(session.course), session._id);
      setNotice(`Attendance code: ${response.data.code}. Expires ${new Date(response.data.expiresAt).toLocaleString()}.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to generate attendance code.');
    } finally {
      setBusy(false);
    }
  };

  const handleViewAttendance = async (session) => {
    setBusy(true);
    setError('');
    try {
      const response = await getSessionAttendance(String(session.course), session._id);
      setAttendance(response.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load attendance.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Instructor workspace</p>
          <h1>Class schedule</h1>
          <p>Create course sessions and generate secure attendance codes. Attendance is verified by the server.</p>
        </header>
        {error && <div className="learning-alert" role="alert">{error}</div>}
        {notice && <p className="learning-preview-notice" role="status">{notice}</p>}

        <div className="instructor-workspace">
          <section className="learning-panel">
            <h2>{editingId ? 'Edit session' : 'Add session'}</h2>
            <form className="learning-form" onSubmit={handleSubmit}>
              <label>
                Course
                <select name="courseId" required value={form.courseId} onChange={changeField}>
                  <option value="">Select assigned course</option>
                  {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
                </select>
              </label>
              <label>
                Session title
                <input name="title" required maxLength={160} value={form.title} onChange={changeField} />
              </label>
              <label>
                Activity type
                <select name="deliveryType" value={form.deliveryType} onChange={changeField}>
                  <option value="physical">Physical</option>
                  <option value="online">Online</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </label>
              <label>
                Start
                <input name="startAt" required type="datetime-local" value={form.startAt} onChange={changeField} />
              </label>
              <label>
                End
                <input name="endAt" required type="datetime-local" value={form.endAt} onChange={changeField} />
              </label>
              <label>
                Venue or meeting details
                <input name="venue" maxLength={300} value={form.venue} onChange={changeField} />
              </label>
              <label>
                Description
                <textarea name="description" maxLength={2000} value={form.description} onChange={changeField} />
              </label>
              <div className="learning-actions">
                <button className="learning-button" disabled={busy || courses.length === 0} type="submit">
                  {busy ? 'Saving…' : editingId ? 'Update session' : 'Add session'}
                </button>
                {editingId && (
                  <button className="learning-button learning-button--secondary" type="button" onClick={() => { setEditingId(''); setForm(emptyForm); }}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="learning-panel">
            <h2>Scheduled sessions</h2>
            {sessions.length === 0 ? (
              <p className="learning-empty">No sessions have been created for your assigned courses.</p>
            ) : (
              <div className="learning-table-wrap">
                <table className="learning-table">
                  <thead><tr><th>Session</th><th>Course</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {sessions.map((session) => (
                      <tr key={session._id}>
                        <td>{session.title}</td>
                        <td>{session.courseTitle}</td>
                        <td>{new Date(session.startAt).toLocaleString()}</td>
                        <td>{session.status}</td>
                        <td>
                          <div className="learning-actions">
                            <button className="learning-text-button" type="button" onClick={() => handleEdit(session)}>Edit</button>
                            <button className="learning-text-button" type="button" onClick={() => handleGenerateCode(session)}>Attendance code</button>
                            <button className="learning-text-button" type="button" onClick={() => handleViewAttendance(session)}>View attendance</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {attendance && (
              <div className="learning-preview-card" style={{ marginTop: '16px' }}>
                <h3>{attendance.session.title}</h3>
                <p>{attendance.records.length} attendance record(s)</p>
                {(attendance.records || []).map((record) => (
                  <p key={record._id}>{record.youth?.fullName}: {record.status} ({record.method})</p>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default InstructorClasses;
