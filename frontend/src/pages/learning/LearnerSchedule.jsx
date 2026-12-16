import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getLearnerCourseSessions } from '../../services/courseService';
import useMyApplicationsQuery from '../../hooks/useMyApplicationsQuery';
import useAuth from '../../hooks/useAuth';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import { LearnerPageHeader, LearnerStatusBadge, LearnerEmptyState } from '../../components/learner/LearnerComponents';
import '../../components/learner/learnerWorkspace.css';
import './learningWorkspace.css';

const LearnerSchedule = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const applicationsQuery = useMyApplicationsQuery();
  const applications = useMemo(
    () => applicationsQuery.data?.data || [],
    [applicationsQuery.data]
  );
  const acceptedCourseIds = applications
    .filter((application) => application.status === 'accepted')
    .map((application) => String(application.course?._id || application.course || ''))
    .filter(Boolean);
  const sessionsQueries = useQueries({
    queries: acceptedCourseIds.map((courseId) => ({
      queryKey: queryKeys.private.courseSessions(userId, courseId),
      queryFn: ({ signal }) => getLearnerCourseSessions(courseId, { signal }),
      enabled: Boolean(userId),
      staleTime: 30 * 1000
    }))
  });
  const courseSessions = sessionsQueries.flatMap((query) => query.data?.data || []);
  const loading = applicationsQuery.isPending || sessionsQueries.some((query) => query.isPending);
  const sessionError = sessionsQueries.find((query) => query.isError)?.error;
  const error = applicationsQuery.isError
    ? applicationsQuery.error?.response?.data?.message || 'Unable to load your schedule.'
    : sessionError?.response?.data?.message || (sessionError ? 'Some course sessions could not be loaded.' : '');

  const scheduleItems = useMemo(() => applications.flatMap((application) => {
    const items = [];
    if (application.nextStep?.scheduledAt) {
      items.push({
        id: `${application._id}-next`,
        date: application.nextStep.scheduledAt,
        title: application.course?.title || 'Application next step',
        detail: application.nextStep.location || 'Location not provided',
        type: application.nextStep.type || 'Scheduled step',
        status: application.status
      });
    }
    if (application.course?.startDate) {
      items.push({
        id: `${application._id}-start`,
        date: application.course.startDate,
        title: application.course.title || 'Course start',
        detail: application.course.location || 'Location not provided',
        type: 'Course start',
        status: application.status
      });
    }
    return items;
  }).concat(courseSessions.map((session) => ({
    id: session._id,
    date: session.startAt,
    title: session.title,
    detail: session.venue || 'Online or hybrid activity',
    type: `${session.deliveryType} session`,
    status: session.status
  }))).sort((a, b) => new Date(a.date) - new Date(b.date)), [applications, courseSessions]);

  if (loading) return <Loader />;

  return (
    <div className="fh-page">
      <Navbar />
      <LearnerPageHeader
        eyebrow="My learning"
        title="Schedule"
        description="Course dates, application next steps, and server-saved sessions supplied by organisations."
      />
      <main className="fh-container">
        {error ? (
          <p className="learning-alert" role="alert">{error}</p>
        ) : scheduleItems.length === 0 ? (
          <LearnerEmptyState
            title="No scheduled items"
            description="Scheduled course dates or next steps will appear when an organisation provides them."
            to="/applications"
            actionLabel="View My Applications"
          />
        ) : (
          <section className="learner-record-list" aria-label="Scheduled learning items">
            {scheduleItems.map((item) => (
              <article className="learner-record-card" key={item.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <p className="learning-eyebrow">{item.type}</p>
                    <h2>{item.title}</h2>
                    <p>{new Date(item.date).toLocaleString()}</p>
                    <p>{item.detail}</p>
                  </div>
                  <LearnerStatusBadge status={item.status} />
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default LearnerSchedule;
