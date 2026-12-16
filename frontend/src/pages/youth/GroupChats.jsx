import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getActiveCourseCall } from '../../services/courseCallService';
import useMyApplicationsQuery from '../../hooks/useMyApplicationsQuery';
import useAuth from '../../hooks/useAuth';
import { getUserCacheKey } from '../../lib/queryClient';

const GroupChats = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const applicationsQuery = useMyApplicationsQuery();
  const applications = useMemo(
    () => applicationsQuery.data?.data || [],
    [applicationsQuery.data]
  );
  const courses = useMemo(() => {
    const enrolledCourses = new Map();
    applications.forEach((application) => {
      if (application.status !== 'accepted' && application.completionStatus !== 'enrolled') return;
      const course = application.course;
      if (course?._id && course.groupChatId && !enrolledCourses.has(String(course._id))) {
        enrolledCourses.set(String(course._id), {
          ...course,
          organisation: application.organisation
        });
      }
    });
    return [...enrolledCourses.values()];
  }, [applications]);
  const callQueries = useQueries({
    queries: courses.map((course) => ({
      queryKey: ['private', userId, 'active-course-call', String(course._id)],
      queryFn: ({ signal }) => getActiveCourseCall(course._id, { signal }),
      enabled: Boolean(userId),
      staleTime: 15 * 1000,
      refetchInterval: 15 * 1000
    }))
  });
  const chats = courses.map((course, index) => ({
    ...course,
    activeCall: callQueries[index]?.data?.callSession || null
  }));
  const callStatusError = callQueries.find((query) => query.isError)?.error
    ?.response?.data?.message || '';
  const loading = applicationsQuery.isPending;
  const error = applicationsQuery.isError
    ? applicationsQuery.error?.response?.data?.message || 'Unable to load your group chats.'
    : '';
  if (loading) return <Loader />;

  return (
    <div className="fh-page">
      <Navbar />
      <main className="fh-container">
        <h1 style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 800 }}>
          Group Chats
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
          Course discussions for your enrolled courses.
        </p>
        {error && <p role="alert" style={{ color: 'var(--danger-text)' }}>{error}</p>}
        {callStatusError && (
          <p role="alert" style={{ color: 'var(--danger-text)', marginBottom: '12px' }}>
            {callStatusError}
          </p>
        )}
        {!error && chats.length === 0 && (
          <p style={{ color: 'var(--text-secondary)' }}>
            Active group chats for your courses will appear here.
          </p>
        )}
        <div style={{ display: 'grid', gap: '12px' }}>
          {chats.map((course) => (
            <article style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px'
            }} key={course._id}>
              <Link
                to={`/group-chats/${course._id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flex: '1 1 220px',
                  textDecoration: 'none'
                }}
              >
                <div>
                  <h2 style={{ color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 800 }}>
                    {course.title}
                  </h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
                    {course.organisation?.name || 'Course'}
                  </p>
                </div>
                <span style={{ color: 'var(--fb-blue)', fontWeight: 800, whiteSpace: 'nowrap' }}>
                  Open chat
                </span>
              </Link>
              {course.activeCall && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    color: 'var(--success-text)',
                    fontSize: '0.82rem',
                    fontWeight: 800
                  }}>
                    Ongoing call
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/calls/${course.activeCall._id}`)}
                    aria-label={`Join the ongoing call for ${course.title}`}
                    style={{
                      border: 0,
                      borderRadius: '8px',
                      padding: '8px 12px',
                      background: 'var(--success-primary)',
                      color: 'var(--text-on-primary)',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Join
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
};

export default GroupChats;
