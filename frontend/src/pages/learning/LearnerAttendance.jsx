import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useMyApplicationsQuery from '../../hooks/useMyApplicationsQuery';
import useAuth from '../../hooks/useAuth';
import { checkInCourseSession, getLearnerCourseSessions } from '../../services/courseService';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import './learningWorkspace.css';

const LearnerAttendance = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const queryClient = useQueryClient();
  const applicationsQuery = useMyApplicationsQuery();
  const applications = (applicationsQuery.data?.data || [])
    .filter((application) => application.status === 'accepted');
  const [courseId, setCourseId] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const sessionsQuery = useQuery({
    queryKey: queryKeys.private.courseSessions(userId, courseId),
    queryFn: ({ signal }) => getLearnerCourseSessions(courseId, { signal }),
    enabled: Boolean(userId && courseId),
    staleTime: 30 * 1000
  });
  const sessions = sessionsQuery.data?.data || [];

  const loadSessions = async (selectedCourseId) => {
    setCourseId(selectedCourseId);
    setSelectedSessionId('');
    setError('');
  };

  const handleCheckIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await checkInCourseSession(courseId, selectedSessionId, code);
      setNotice(response.message || 'Attendance recorded.');
      setCode('');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.private.courseSessions(userId, courseId)
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.private.youthDashboardRoot(userId)
        })
      ]);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to record attendance.');
    } finally {
      setBusy(false);
    }
  };

  if (applicationsQuery.isPending) return <Loader message="Loading accepted courses..." />;

  const presentRecords = sessions.filter((session) => session.attendance);
  const physicalSessions = sessions.filter((session) => session.deliveryType === 'physical' || session.deliveryType === 'hybrid');
  const percentage = physicalSessions.length
    ? Math.round((presentRecords.length / physicalSessions.length) * 100)
    : 0;

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Learner dashboard</p>
          <h1>Class attendance</h1>
          <p>Use the current secure code provided by your instructor for an active session.</p>
        </header>
        {(error || applicationsQuery.isError || sessionsQuery.isError) && (
          <div className="learning-alert" role="alert">
            {error
              || applicationsQuery.error?.response?.data?.message
              || sessionsQuery.error?.response?.data?.message
              || 'Unable to load learning records.'}
          </div>
        )}
        {notice && <p className="learning-preview-notice" role="status">{notice}</p>}

        <section className="learning-panel">
          <h2>Session check-in</h2>
          {applications.length === 0 ? (
            <p className="learning-empty">Accepted courses are required before attendance check-in.</p>
          ) : (
            <form className="learning-form" onSubmit={handleCheckIn}>
              <label>
                Accepted course
                <select value={courseId} onChange={(event) => loadSessions(event.target.value)}>
                  <option value="">Select course</option>
                  {applications.map((application) => (
                    <option key={application._id} value={application.course?._id}>{application.course?.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Session
                <select value={selectedSessionId} onChange={(event) => setSelectedSessionId(event.target.value)}>
                  <option value="">Select session</option>
                  {sessions.map((session) => (
                    <option key={session._id} value={session._id}>
                      {session.title} — {new Date(session.startAt).toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Six-digit attendance code
                <input
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  required
                />
              </label>
              <button className="learning-button" type="submit" disabled={busy || sessionsQuery.isFetching || !courseId || !selectedSessionId || code.length !== 6}>
                {busy ? 'Checking in…' : 'Check in'}
              </button>
            </form>
          )}
        </section>

        {courseId && (
          <section className="learning-panel" style={{ marginTop: '16px' }}>
            <h2>Attendance history</h2>
            <p className="learning-muted">Recorded sessions: {presentRecords.length}; physical/hybrid sessions: {physicalSessions.length}; recorded attendance: {percentage}%</p>
            {sessionsQuery.isFetching && <p role="status">Loading course sessions...</p>}
            {sessions.length === 0 ? (
              <p className="learning-empty">No sessions are scheduled for this course.</p>
            ) : (
              <div className="learning-table-wrap">
                <table className="learning-table">
                  <thead><tr><th>Session</th><th>Date</th><th>Venue</th><th>Status</th></tr></thead>
                  <tbody>
                    {sessions.map((session) => (
                      <tr key={session._id}>
                        <td>{session.title}</td>
                        <td>{new Date(session.startAt).toLocaleString()}</td>
                        <td>{session.venue || '—'}</td>
                        <td>{session.attendance?.status || 'Not recorded'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default LearnerAttendance;
