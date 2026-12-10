import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { NotificationContext } from '../../context/NotificationContext';
import { getYouthCertificates } from '../../services/certificateService';
import { getMyApplications } from '../../services/applicationService';
import { getCourseClassroom, getLearnerCourseSessions } from '../../services/courseService';
import useAuth from '../../hooks/useAuth';
import { resolveImageUrl } from '../../utils/imageUrl';
import './Home.css';

const EMPTY_DASHBOARD = {
  courses: [],
  certificates: [],
  sessions: [],
  loadedAt: 0
};

const getCourseProgress = (courseRecord) => {
  const lessons = (courseRecord.classroom?.course?.curriculum || [])
    .flatMap((section) => section.lessons || []);
  const lessonIds = new Set(lessons.map((lesson) => String(lesson.id)));
  const completedLessons = (courseRecord.classroom?.learningProgress?.completedLessons || [])
    .filter((lesson) => lessonIds.has(String(lesson.lessonId)));
  const completedIds = new Set(completedLessons.map((lesson) => String(lesson.lessonId)));
  const completed = courseRecord.application.completionStatus === 'completed'
    ? lessons.length
    : completedIds.size;

  return {
    lessons,
    completedLessons,
    completedIds,
    completed,
    total: lessons.length,
    percent: lessons.length ? Math.round((completed / lessons.length) * 100) : 0
  };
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
  const { unreadCount = 0 } = useContext(NotificationContext) || {};
  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [partialErrors, setPartialErrors] = useState([]);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError('');
      setPartialErrors([]);

      try {
        const [applicationsResult, certificatesResult] = await Promise.allSettled([
          getMyApplications(),
          getYouthCertificates()
        ]);

        if (applicationsResult.status === 'rejected') {
          throw applicationsResult.reason;
        }

        const applications = applicationsResult.value?.data || [];
        const acceptedApplications = applications.filter((application) => (
          application.status === 'accepted' && application.course?._id
        ));
        const issues = [];

        const courseResults = await Promise.all(acceptedApplications.map(async (application) => {
          const [classroomResult, sessionsResult] = await Promise.allSettled([
            getCourseClassroom(application.course._id),
            getLearnerCourseSessions(application.course._id)
          ]);

          if (classroomResult.status === 'rejected') {
            issues.push(`Progress for ${application.course.title || 'an enrolled course'} could not be loaded.`);
          }
          if (sessionsResult.status === 'rejected') {
            issues.push(`Schedule for ${application.course.title || 'an enrolled course'} could not be loaded.`);
          }

          return {
            application,
            classroom: classroomResult.status === 'fulfilled' ? classroomResult.value?.data : null,
            sessions: sessionsResult.status === 'fulfilled' ? sessionsResult.value?.data || [] : []
          };
        }));

        if (certificatesResult.status === 'rejected') {
          issues.push('Your certificate records could not be loaded.');
        }

        if (!active) return;
        setDashboard({
          courses: courseResults,
          certificates: certificatesResult.status === 'fulfilled'
            ? certificatesResult.value?.data || []
            : [],
          loadedAt: Date.now(),
          sessions: courseResults.flatMap((courseRecord) => (
            (Array.isArray(courseRecord.sessions) ? courseRecord.sessions : []).map((session) => ({
              ...session,
              courseTitle: courseRecord.classroom?.course?.title
                || courseRecord.application.course.title
                || 'Enrolled course',
              courseId: courseRecord.application.course._id,
              completionStatus: courseRecord.application.completionStatus
            }))
          ))
        });
        setPartialErrors(issues);
      } catch (loadError) {
        if (active) {
          setError(loadError?.response?.data?.message || 'Unable to load your learning dashboard.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const displayName = getDisplayName(user);
  const today = new Date();
  const dateLabel = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const acceptedCourses = dashboard.courses.map((courseRecord) => {
    const progress = getCourseProgress(courseRecord);
    return {
      ...courseRecord,
      progress,
      course: {
        ...courseRecord.application.course,
        ...courseRecord.classroom?.course,
        organisation: courseRecord.application.organisation
      }
    };
  });

  const issuedCertificates = dashboard.certificates.filter((certificate) => certificate.status === 'issued');
  const completedCourses = acceptedCourses.filter((courseRecord) => (
    courseRecord.application.completionStatus === 'completed'
  ));
  const inProgressCourses = acceptedCourses.filter((courseRecord) => (
    courseRecord.application.completionStatus !== 'completed'
  ));
  const totalLessons = acceptedCourses.reduce((total, courseRecord) => (
    total + courseRecord.progress.total
  ), 0);
  const completedLessons = acceptedCourses.reduce((total, courseRecord) => (
    total + courseRecord.progress.completed
  ), 0);
  const remainingLessons = Math.max(0, totalLessons - completedLessons);
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const continueCourses = [...inProgressCourses]
    .sort((left, right) => (
      new Date(right.classroom?.learningProgress?.lastAccessedAt || 0)
      - new Date(left.classroom?.learningProgress?.lastAccessedAt || 0)
    ))
    .slice(0, 4);

  const upcomingActivities = (() => {
    const now = dashboard.loadedAt;
    const sessions = dashboard.sessions
      .filter((session) => (
        session.status === 'scheduled'
        && session.completionStatus !== 'completed'
        && new Date(session.startAt).getTime() >= now
      ))
      .map((session) => ({
        id: `session-${session._id}`,
        title: session.title,
        courseTitle: session.courseTitle,
        courseId: session.courseId,
        type: session.deliveryType === 'physical' ? 'Classroom session' : 'Live learning session',
        date: session.startAt,
        href: `/courses/${session.courseId}/classroom`
      }));

    const outstandingAssessments = acceptedCourses
      .filter((courseRecord) => courseRecord.application.completionStatus !== 'completed')
      .flatMap((courseRecord) => {
        const submissions = courseRecord.classroom?.learningProgress?.assessmentSubmissions || [];
        const submittedAssessmentIds = new Set(submissions.map((submission) => (
          `${submission.lessonId}:${submission.blockId}`
        )));

        return courseRecord.progress.lessons.flatMap((lesson) => (
          (lesson.contentBlocks || [])
            .filter((block) => (
              block.type === 'assessment'
              && !submittedAssessmentIds.has(`${lesson.id}:${block.id}`)
            ))
            .map((block) => ({
              id: `assessment-${courseRecord.application.course._id}-${lesson.id}-${block.id}`,
              title: block.content?.title || 'Learning assessment',
              courseTitle: courseRecord.course.title || 'Enrolled course',
              courseId: courseRecord.application.course._id,
              type: block.content?.kind === 'assignment' ? 'Assignment' : 'Quiz',
              date: block.content?.dueAt || null,
              href: `/courses/${courseRecord.application.course._id}/classroom`
            }))
        ));
      });

    return [...sessions, ...outstandingAssessments]
      .sort((left, right) => {
        if (!left.date) return right.date ? 1 : 0;
        if (!right.date) return -1;
        return new Date(left.date) - new Date(right.date);
      })
      .slice(0, 5);
  })();

  const recentActivities = (() => {
    const activities = [];

    acceptedCourses.forEach((courseRecord) => {
      const courseTitle = courseRecord.course.title || 'Enrolled course';
      const progress = courseRecord.classroom?.learningProgress || {};

      (courseRecord.application.timeline || [])
        .filter((entry) => entry.status === 'accepted' && entry.timestamp)
        .forEach((entry) => {
          activities.push({
            id: `enrolled-${courseRecord.application._id}`,
            title: 'Started a new course',
            courseTitle,
            date: entry.timestamp,
            type: 'Course'
          });
        });

      courseRecord.progress.lessons.forEach((lesson) => {
        const completedRecord = courseRecord.progress.completedLessons.find(
          (item) => String(item.lessonId) === String(lesson.id)
        );
        if (completedRecord?.completedAt) {
          activities.push({
            id: `lesson-${courseRecord.application.course._id}-${lesson.id}`,
            title: `Completed ${lesson.title || 'a lesson'}`,
            courseTitle,
            date: completedRecord.completedAt,
            type: 'Lesson'
          });
        }

        (progress.assessmentSubmissions || [])
          .filter((submission) => String(submission.lessonId) === String(lesson.id))
          .forEach((submission) => {
            const block = (lesson.contentBlocks || []).find(
              (item) => String(item.id) === String(submission.blockId)
            );
            activities.push({
              id: `submission-${courseRecord.application.course._id}-${submission.id}`,
              title: `Submitted ${block?.content?.title || 'an assessment'}`,
              courseTitle,
              date: submission.submittedAt,
              type: 'Assessment'
            });
          });
      });

      if (progress.lastAccessedAt && progress.currentLessonId) {
        const currentLesson = courseRecord.progress.lessons.find(
          (lesson) => String(lesson.id) === String(progress.currentLessonId)
        );
        activities.push({
          id: `access-${courseRecord.application.course._id}`,
          title: currentLesson?.title
            ? `Continued ${currentLesson.title}`
            : 'Continued learning',
          courseTitle,
          date: progress.lastAccessedAt,
          type: 'Course'
        });
      }
    });

    dashboard.sessions
      .filter((session) => (
        ['present', 'late'].includes(session.attendance?.status)
        && session.attendance?.checkedInAt
      ))
      .forEach((session) => {
        activities.push({
          id: `attendance-${session._id}`,
          title: `Attended ${session.title}`,
          courseTitle: session.courseTitle,
          date: session.attendance.checkedInAt,
          type: 'Class'
        });
      });

    issuedCertificates.forEach((certificate) => {
      activities.push({
        id: `certificate-${certificate._id}`,
        title: 'Earned a certificate',
        courseTitle: certificate.snapshot?.courseTitle || certificate.course?.title || 'Course',
        date: certificate.issueDate,
        type: 'Achievement'
      });
    });

    return activities
      .filter((activity) => activity.date && !Number.isNaN(new Date(activity.date).getTime()))
      .sort((left, right) => new Date(right.date) - new Date(left.date))
      .slice(0, 6);
  })();

  if (loading) return <Loader />;

  const statCards = [
    { label: 'Enrolled courses', value: acceptedCourses.length, icon: '▤', tone: 'green' },
    { label: 'In progress', value: inProgressCourses.length, icon: '◷', tone: 'blue' },
    { label: 'Completed', value: completedCourses.length, icon: '✓', tone: 'mint' },
    { label: 'Certificates', value: issuedCertificates.length, icon: '◇', tone: 'gold' }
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
              <span className="learning-stat__value">{error ? '—' : card.value}</span>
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
              <strong className="learning-progress-panel__percent">{overallProgress}%</strong>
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
            <div><strong>{completedLessons}</strong><span>Lessons completed</span></div>
            <div><strong>{remainingLessons}</strong><span>Lessons remaining</span></div>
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

            {continueCourses.length === 0 ? (
              <div className="learning-dashboard__empty">
                <strong>No courses in progress yet</strong>
                <p>Accepted courses will appear here when you are ready to learn.</p>
                <Link to="/courses">Explore courses</Link>
              </div>
            ) : (
              <div className="learning-continue-list">
                {continueCourses.map((courseRecord) => {
                  const { course, progress, classroom } = courseRecord;
                  const cover = resolveImageUrl(course.coverImage);
                  const lastAccessed = classroom?.learningProgress?.lastAccessedAt;
                  return (
                    <article className="learning-continue-card" key={courseRecord.application.course._id}>
                      {cover ? (
                        <img className="learning-continue-card__cover" src={cover} alt="" loading="lazy" />
                      ) : (
                        <div className="learning-continue-card__cover learning-continue-card__cover--empty" aria-hidden="true">Learn</div>
                      )}
                      <div className="learning-continue-card__content">
                        <h3>{course.title || 'Enrolled course'}</h3>
                        <p>{course.organisation?.name || 'Your learning provider'}</p>
                        <div className="learning-continue-card__progress-label">
                          <span>{progress.completed} of {progress.total} lessons</span>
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
                        to={`/courses/${courseRecord.application.course._id}/classroom`}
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
            {upcomingActivities.length === 0 ? (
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
            {recentActivities.length === 0 ? (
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
            {issuedCertificates.length === 0 && completedCourses.length === 0 ? (
              <div className="learning-dashboard__empty learning-dashboard__empty--compact">
                <strong>Your achievements start here</strong>
                <p>Earned certificates and completed courses will be collected here.</p>
              </div>
            ) : (
              <ul className="learning-achievement-list">
                {issuedCertificates.slice(0, 3).map((certificate) => (
                  <li key={certificate._id}>
                    <span className="learning-achievement-list__icon" aria-hidden="true">◇</span>
                    <span>
                      <strong>{certificate.snapshot?.courseTitle || certificate.course?.title || 'Course certificate'}</strong>
                      <small>Certificate earned · {formatDate(certificate.issueDate)}</small>
                    </span>
                  </li>
                ))}
                {completedCourses.slice(0, Math.max(0, 3 - issuedCertificates.length)).map((courseRecord) => (
                  <li key={`completed-${courseRecord.application.course._id}`}>
                    <span className="learning-achievement-list__icon" aria-hidden="true">✓</span>
                    <span>
                      <strong>{courseRecord.course.title || 'Course completed'}</strong>
                      <small>Course completed{courseRecord.application.completionMarkedAt
                        ? ` · ${formatDate(courseRecord.application.completionMarkedAt)}`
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
