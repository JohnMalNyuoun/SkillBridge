import { useContext, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { NotificationContext } from '../../context/NotificationContext';
import { getYouthDashboardSummary } from '../../services/dashboardService';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import useAuth from '../../hooks/useAuth';
import { resolveImageUrl } from '../../utils/imageUrl';
import './Home.css';

const EMPTY_DASHBOARD = {
  courses: [],
  upcomingSessions: [],
  upcomingAssessments: [],
  recentActivities: [],
  certificates: { issuedCount: 0, recent: [] },
  sectionErrors: []
};

const formatDate = (value, options = { month: 'short', day: 'numeric' }) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, options);
};

const getDisplayName = (user) => (
  user?.fullName?.trim()
  || user?.name?.trim()
  || user?.email?.split('@')[0]
  || 'Learner'
);

const getInitials = (name) => name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0].toUpperCase())
  .join('');

const Home = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const { unreadCount = 0 } = useContext(NotificationContext) || {};
  const [photoFailed, setPhotoFailed] = useState(false);
  const dashboardQuery = useQuery({
    queryKey: queryKeys.private.youthDashboard(userId),
    queryFn: async ({ signal }) => {
      const response = await getYouthDashboardSummary(undefined, { signal });
      if (!Array.isArray(response?.data?.courses)) {
        throw new Error('The dashboard summary response is invalid.');
      }
      return response.data;
    },
    enabled: Boolean(userId),
    staleTime: 45 * 1000
  });
  const dashboard = { ...EMPTY_DASHBOARD, ...(dashboardQuery.data || {}) };
  const loading = dashboardQuery.isPending;
  const error = dashboardQuery.isError
    ? dashboardQuery.error?.response?.data?.message || dashboardQuery.error?.message
      || 'Unable to load your learning dashboard.'
    : '';
  const partialErrors = (dashboard.sectionErrors || []).map((section) => section.message);

  const displayName = getDisplayName(user);
  const today = new Date();
  const dateLabel = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const enrolledCourses = dashboard.courses || [];
  const completedCourses = enrolledCourses.filter((course) => course.completionStatus === 'completed');
  const inProgressCourses = enrolledCourses.filter((course) => course.completionStatus !== 'completed');
  const totalLessons = enrolledCourses.reduce((total, course) => (
    total + course.progress.totalLessons
  ), 0);
  const completedLessons = enrolledCourses.reduce((total, course) => (
    total + course.progress.completedLessons
  ), 0);
  const remainingLessons = Math.max(0, totalLessons - completedLessons);
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const continueCourses = [...inProgressCourses]
    .sort((left, right) => (
      new Date(right.progress.lastAccessedAt || 0)
      - new Date(left.progress.lastAccessedAt || 0)
    ))
    .slice(0, 4);

  const upcomingActivities = [
    ...(dashboard.upcomingSessions || []).map((session) => ({
      id: `session-${session.id}`,
      title: session.title,
      courseTitle: session.courseTitle,
      courseId: session.courseId,
      type: session.deliveryType === 'physical' ? 'Classroom session' : 'Live learning session',
      date: session.startAt,
      href: `/courses/${session.courseId}/classroom`
    })),
    ...(dashboard.upcomingAssessments || []).map((assessment) => ({
      id: assessment.id,
      title: assessment.title,
      courseTitle: assessment.courseTitle,
      courseId: assessment.courseId,
      type: assessment.type,
      date: assessment.dueAt,
      href: `/courses/${assessment.courseId}/classroom`
    }))
  ].sort((left, right) => {
    if (!left.date) return right.date ? 1 : 0;
    if (!right.date) return -1;
    return new Date(left.date) - new Date(right.date);
  }).slice(0, 5);
  const recentActivities = dashboard.recentActivities || [];
  const recentCertificates = dashboard.certificates?.recent || [];

  const statCards = [
    { label: 'Enrolled courses', value: enrolledCourses.length, icon: '▤', tone: 'green' },
    { label: 'In progress', value: inProgressCourses.length, icon: '◷', tone: 'blue' },
    { label: 'Completed', value: completedCourses.length, icon: '✓', tone: 'mint' },
    { label: 'Certificates', value: dashboard.certificates?.issuedCount || 0, icon: '◇', tone: 'gold' }
  ];

  return (
    <div className="fh-page">
      <Navbar />
      <main className="fh-container learning-dashboard">
        <header className="learning-dashboard__welcome">
          <div className="learning-dashboard__identity">
            <div className="learning-dashboard__avatar" aria-hidden="true">
              {user?.photo && !photoFailed ? (
                <img
                  src={resolveImageUrl(user.photo)}
                  alt=""
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <span>{getInitials(displayName)}</span>
              )}
            </div>
            <div>
              <p className="learning-dashboard__eyebrow">Your learning dashboard</p>
              <h1>Welcome back, {displayName}</h1>
              <p>Keep learning, keep growing. Here&apos;s your learning journey at a glance.</p>
            </div>
          </div>
          <div className="learning-dashboard__welcome-meta">
            <span>{dateLabel}</span>
            <Link
              className="learning-dashboard__notification"
              to="/notifications"
              aria-label={unreadCount ? `${unreadCount} unread notifications` : 'Notifications'}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 21h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              {unreadCount > 0 && <span className="learning-dashboard__notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </Link>
          </div>
        </header>

        {error && <p className="learning-dashboard__alert" role="alert">{error}</p>}
        {partialErrors.length > 0 && (
          <div className="learning-dashboard__alert" role="status">
            {partialErrors.map((message) => <p key={message}>{message}</p>)}
          </div>
        )}

        <section className="learning-dashboard__stats" aria-label="Learning statistics">
          {statCards.map((card) => (
            <article className={`learning-stat learning-stat--${card.tone}`} key={card.label}>
              <span className="learning-stat__icon" aria-hidden="true">{card.icon}</span>
              <span className="learning-stat__value">
                {loading ? '…' : error ? '—' : card.value}
              </span>
              <span className="learning-stat__label">{card.label}</span>
            </article>
          ))}
        </section>

        <section className="learning-progress-panel" aria-labelledby="overall-progress-title">
          <div className="learning-progress-panel__main">
            <div className="learning-dashboard__section-heading">
              <div>
                <p className="learning-dashboard__eyebrow">Your journey</p>
                <h2 id="overall-progress-title">Overall learning progress</h2>
              </div>
              <strong className="learning-progress-panel__percent">
                {loading ? '…' : error ? '—' : `${overallProgress}%`}
              </strong>
            </div>
            <progress
              className="learning-progress-bar"
              max="100"
              value={overallProgress}
              aria-label={`Overall learning progress ${overallProgress}%`}
            />
            <p className="learning-progress-panel__message">
              {totalLessons
                ? 'Every completed lesson moves you closer to your goals.'
                : 'Your lesson progress will appear here once your enrolled courses have learning content.'}
            </p>
          </div>
          <div className="learning-progress-panel__totals">
            <div><strong>{loading ? '…' : error ? '—' : completedLessons}</strong><span>Lessons completed</span></div>
            <div><strong>{loading ? '…' : error ? '—' : remainingLessons}</strong><span>Lessons remaining</span></div>
          </div>
        </section>

        <section className="learning-dashboard__main-grid">
          <div className="learning-dashboard__section">
            <div className="learning-dashboard__section-heading">
              <div>
                <p className="learning-dashboard__eyebrow">Pick up where you left off</p>
                <h2>Continue learning</h2>
              </div>
              <Link to="/my-courses">View all my courses</Link>
            </div>

            {loading ? (
              <div className="learning-dashboard__empty"><strong>Loading your courses…</strong></div>
            ) : error ? (
              <div className="learning-dashboard__empty"><strong>Courses are temporarily unavailable.</strong></div>
            ) : continueCourses.length === 0 ? (
              <div className="learning-dashboard__empty">
                <strong>No courses in progress yet</strong>
                <p>Accepted courses will appear here when you are ready to learn.</p>
                <Link to="/courses">Explore courses</Link>
              </div>
            ) : (
              <div className="learning-continue-list">
                {continueCourses.map((course) => {
                  const { progress } = course;
                  const cover = resolveImageUrl(course.coverImage);
                  const lastAccessed = progress.lastAccessedAt;
                  return (
                    <article className="learning-continue-card" key={course.courseId}>
                      {cover ? (
                        <img className="learning-continue-card__cover" src={cover} alt="" loading="lazy" />
                      ) : (
                        <div className="learning-continue-card__cover learning-continue-card__cover--empty" aria-hidden="true">Learn</div>
                      )}
                      <div className="learning-continue-card__content">
                        <h3>{course.title || 'Enrolled course'}</h3>
                        <p>{course.organisationName || 'Your learning provider'}</p>
                        <div className="learning-continue-card__progress-label">
                          <span>{progress.completedLessons} of {progress.totalLessons} lessons</span>
                          <strong>{progress.percent}%</strong>
                        </div>
                        <progress
                          className="learning-progress-bar learning-progress-bar--small"
                          max="100"
                          value={progress.percent}
                          aria-label={`${course.title || 'Course'} progress ${progress.percent}%`}
                        />
                        <p className="learning-continue-card__last-accessed">
                          {lastAccessed ? `Last studied ${formatDate(lastAccessed)}` : 'Not started yet'}
                        </p>
                      </div>
                      <Link
                        className="learning-dashboard__button"
                        to={`/courses/${course.courseId}/classroom`}
                      >
                        Continue
                      </Link>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="learning-dashboard__section" aria-labelledby="upcoming-title">
            <div className="learning-dashboard__section-heading">
              <div>
                <p className="learning-dashboard__eyebrow">Stay on track</p>
                <h2 id="upcoming-title">Upcoming activities</h2>
              </div>
              <Link to="/learning/schedule">Schedule</Link>
            </div>
            {loading ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Loading upcoming activities…</strong>
              </div>
            ) : error ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Upcoming activities are temporarily unavailable.</strong>
              </div>
            ) : upcomingActivities.length === 0 ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>You&apos;re all caught up!</strong>
                <p>No upcoming sessions or outstanding assessments.</p>
              </div>
            ) : (
              <ul className="learning-activity-list">
                {upcomingActivities.map((activity) => (
                  <li key={activity.id}>
                    <Link to={activity.href} className="learning-activity-item">
                      <span className="learning-activity-item__marker" aria-hidden="true" />
                      <span className="learning-activity-item__content">
                        <strong>{activity.title}</strong>
                        <span>{activity.courseTitle}</span>
                        <small>{activity.type} · {activity.date ? formatDate(activity.date, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        }) : 'No deadline set'}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </section>

        <section className="learning-dashboard__bottom-grid">
          <div className="learning-dashboard__section">
            <div className="learning-dashboard__section-heading">
              <div>
                <p className="learning-dashboard__eyebrow">Your latest steps</p>
                <h2>Recent learning activity</h2>
              </div>
              <Link to="/learning/progress">Learning progress</Link>
            </div>
            {loading ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Loading recent activity…</strong>
              </div>
            ) : error ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Recent activity is temporarily unavailable.</strong>
              </div>
            ) : recentActivities.length === 0 ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Your activity will show here</strong>
                <p>Completed lessons, submitted assessments, and earned certificates will appear here.</p>
              </div>
            ) : (
              <ul className="learning-activity-list learning-activity-list--recent">
                {recentActivities.map((activity) => (
                  <li key={activity.id}>
                    <div className="learning-activity-item">
                      <span className="learning-activity-item__marker learning-activity-item__marker--done" aria-hidden="true">✓</span>
                      <span className="learning-activity-item__content">
                        <strong>{activity.title}</strong>
                        <span>{activity.courseTitle}</span>
                        <small>{activity.type} · {formatDate(activity.date, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}</small>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="learning-dashboard__section">
            <div className="learning-dashboard__section-heading">
              <div>
                <p className="learning-dashboard__eyebrow">What you&apos;ve achieved</p>
                <h2>Learning achievements</h2>
              </div>
              <Link to="/learning/certificates">View all achievements</Link>
            </div>
            {loading ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Loading achievements…</strong>
              </div>
            ) : error ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Achievements are temporarily unavailable.</strong>
              </div>
            ) : recentCertificates.length === 0 && completedCourses.length === 0 ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Your achievements start here</strong>
                <p>Earned certificates and completed courses will be collected here.</p>
              </div>
            ) : (
              <ul className="learning-achievement-list">
                {recentCertificates.slice(0, 3).map((certificate) => (
                  <li key={certificate.id}>
                    <span className="learning-achievement-list__icon" aria-hidden="true">◇</span>
                    <span>
                      <strong>{certificate.courseTitle || 'Course certificate'}</strong>
                      <small>Certificate earned · {formatDate(certificate.issueDate)}</small>
                    </span>
                  </li>
                ))}
                {completedCourses.slice(0, Math.max(0, 3 - recentCertificates.length)).map((course) => (
                  <li key={`completed-${course.courseId}`}>
                    <span className="learning-achievement-list__icon" aria-hidden="true">✓</span>
                    <span>
                      <strong>{course.title || 'Course completed'}</strong>
                      <small>Course completed{course.completionMarkedAt
                        ? ` · ${formatDate(course.completionMarkedAt)}`
                        : ''}</small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default Home;
