import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import ShareButton from '../../components/common/ShareButton';
import BroadcastAuthor from '../../components/common/BroadcastAuthor';
import api from '../../services/api';
import { addCourseComment, getAllCourses, toggleCourseReaction } from '../../services/courseService';
import { getMyApplications } from '../../services/applicationService';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../../utils/constants';
import { resolveImageUrl } from '../../utils/imageUrl';
import useAuth from '../../hooks/useAuth';

const Home = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [broadcastError, setBroadcastError] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commentOpen, setCommentOpen] = useState({});
  const [reactingCourseId, setReactingCourseId] = useState('');
  const [commentingCourseId, setCommentingCourseId] = useState('');
  const [appliedCourseIds, setAppliedCourseIds] = useState(new Set());
  const [applications, setApplications] = useState([]);
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('all');
  const [filters, setFilters] = useState({ search: '', category: '', deliveryMode: '' });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [coursesRes, appsRes] = await Promise.all([
          getAllCourses(),
          getMyApplications()
        ]);

        setCourses(coursesRes.data || []);

        const learnerApplications = appsRes.data || [];
        setApplications(learnerApplications);
        const appliedIds = new Set(learnerApplications.map((app) => app.course?._id).filter(Boolean));
        setAppliedCourseIds(appliedIds);
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load course feed');
      } finally {
        setLoading(false);
      }
    };
    const fetchBroadcasts = async () => {
      try {
        const response = await api.get('/broadcasts', { params: { limit: 20 } });
        setBroadcasts(response?.data?.data || []);
      } catch (err) {
        console.error(err);
        setBroadcastError(err?.response?.data?.message || 'Failed to load updates');
      }
    };
    fetchData();
    fetchBroadcasts();
  }, []);

  if (loading) return <Loader />;

  const searchTerm = filters.search.trim().toLowerCase();
  const visibleCourses = courses.filter((course) => {
    const matchesSearch = !searchTerm || [
      course.title,
      course.description,
      course.organisation?.name,
      course.location
    ].some((value) => value?.toLowerCase().includes(searchTerm));

    return matchesSearch
      && (!filters.category || course.category === filters.category)
      && (!filters.deliveryMode || course.deliveryMode === filters.deliveryMode);
  });
  const acceptedApplications = applications.filter((application) => application.status === 'accepted');
  const applicationStages = [
    { value: 'submitted', label: 'Submitted' },
    { value: 'under_review', label: 'Under review' },
    { value: 'shortlisted', label: 'Shortlisted' },
    { value: 'accepted', label: 'Accepted' }
  ];
  const filteredApplications = applications
    .filter((application) => {
      const matchesStatus = applicationStatusFilter === 'all' || application.status === applicationStatusFilter;
      const applicationSearch = [
        application.course?.title,
        application.status?.replace(/_/g, ' ')
      ].filter(Boolean).join(' ').toLowerCase();
      const matchesSearch = !searchTerm || applicationSearch.includes(searchTerm);
      return matchesStatus && matchesSearch;
    })
    .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));

  const updateCourseEngagement = (courseId, updater) => {
    setCourses((prev) => prev.map((course) => {
      if (course._id !== courseId) return course;

      const current = course.engagement || {
        reactionsCount: 0,
        commentsCount: 0,
        reactedByMe: false,
        recentComments: []
      };

      return {
        ...course,
        engagement: updater(current)
      };
    }));
  };

  const handleToggleReaction = async (courseId) => {
    setReactingCourseId(courseId);
    setError('');

    try {
      const response = await toggleCourseReaction(courseId);
      const payload = response.data;

      updateCourseEngagement(courseId, (current) => ({
        ...current,
        reactedByMe: payload.reacted,
        reactionsCount: payload.reactionsCount,
        commentsCount: payload.commentsCount
      }));
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update reaction');
    } finally {
      setReactingCourseId('');
    }
  };

  const handleSubmitComment = async (courseId) => {
    const text = (commentDrafts[courseId] || '').trim();
    if (!text) return;

    setCommentingCourseId(courseId);
    setError('');

    try {
      const response = await addCourseComment(courseId, text);
      const payload = response.data;

      updateCourseEngagement(courseId, (current) => ({
        ...current,
        commentsCount: payload.commentsCount,
        recentComments: [payload.comment, ...(current.recentComments || [])].slice(0, 3)
      }));

      setCommentDrafts((prev) => ({ ...prev, [courseId]: '' }));
      setCommentOpen((prev) => ({ ...prev, [courseId]: true }));
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to add comment');
    } finally {
      setCommentingCourseId('');
    }
  };

  return (
    <div className="dashboard-shell" style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      <main className="fh-container">
        <header style={{ marginBottom: '18px', padding: '8px 0 4px' }}>
          <p style={{
            color: 'var(--fb-blue)',
            fontSize: '0.72rem',
            fontWeight: 900,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: '4px'
          }}>
            SkillBridge Community
          </p>
          <h1 style={{
            color: 'var(--text-primary)',
            fontSize: '1.6rem',
            fontWeight: 900,
            marginBottom: '4px'
          }}>
            Welcome back{user?.fullName ? `, ${user.fullName}` : ''}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Continue learning, explore new opportunities, and make progress toward your goals.
          </p>
          <p style={{ color: 'var(--fb-blue-dark)', fontSize: '0.8rem', marginTop: '6px' }}>
            Active courses only: expired application deadlines are hidden.
          </p>
        </header>

        <section className="dashboard-metric-grid" aria-label="Learner summary">
          <a className="dashboard-metric-card" href="#course-discovery">
            <span className="dashboard-metric-card__label">Available courses</span>
            <span className="dashboard-metric-card__value">{error ? '—' : courses.length}</span>
          </a>
          <a className="dashboard-metric-card" href="#my-applications">
            <span className="dashboard-metric-card__label">My applications</span>
            <span className="dashboard-metric-card__value">{error ? '—' : applications.length}</span>
          </a>
          <Link className="dashboard-metric-card" to="/my-courses">
            <span className="dashboard-metric-card__label">Accepted courses</span>
            <span className="dashboard-metric-card__value">{error ? '—' : acceptedApplications.length}</span>
          </Link>
          <Link className="dashboard-metric-card" to="/learning/progress">
            <span className="dashboard-metric-card__label">Learning progress</span>
            <span className="dashboard-metric-card__value">View</span>
          </Link>
        </section>

        <section className="dashboard-workspace" aria-label="Learner application overview">
          <div className="dashboard-panel">
            <h2>Application progress</h2>
            <div className="dashboard-funnel">
              {applicationStages.map((stage) => (
                <button
                  key={stage.value}
                  type="button"
                  className="dashboard-funnel__step"
                  aria-pressed={applicationStatusFilter === stage.value}
                  onClick={() => setApplicationStatusFilter((current) => (
                    current === stage.value ? 'all' : stage.value
                  ))}
                >
                  <span className="dashboard-funnel__label">{stage.label}</span>
                  <span className="dashboard-funnel__value">
                    {applications.filter((application) => application.status === stage.value).length}
                  </span>
                </button>
              ))}
            </div>
            <Link to="/my-courses" style={{ display: 'inline-block', marginTop: '14px', color: 'var(--workspace-accent)', fontSize: '0.84rem', fontWeight: 800 }}>
              Continue learning
            </Link>
          </div>

          <div className="dashboard-panel" id="my-applications">
            <div className="dashboard-table-heading">
              <div>
                <h2>My applications</h2>
                <p>{filteredApplications.length} matching record{filteredApplications.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            {filteredApplications.length === 0 ? (
              <div className="dashboard-table-empty">
                {applications.length ? 'No applications match these filters.' : 'Your applications will appear here.'}
              </div>
            ) : (
              <div className="fh-data-table-wrap">
                <table className="fh-data-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Applied</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.slice(0, 8).map((application) => (
                      <tr key={application._id}>
                        <td>{application.course?.title || 'Course application'}</td>
                        <td>{application.createdAt ? new Date(application.createdAt).toLocaleDateString() : '—'}</td>
                        <td>
                          <span className="dashboard-status-tag">
                            {(application.status || 'unknown').replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section id="course-discovery" aria-labelledby="course-discovery-heading">
          <div style={{ marginBottom: '14px' }}>
            <h2 id="course-discovery-heading" style={{ color: 'var(--text-primary)', fontSize: '1.2rem', fontWeight: 850 }}>
              Explore courses
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              {visibleCourses.length} {visibleCourses.length === 1 ? 'course' : 'courses'} match your filters.
            </p>
          </div>

        <section aria-label="Filter courses" className="dashboard-controls">
          <label>
            Search courses
            <input
              type="search"
              aria-label="Search courses"
              placeholder="Search courses or organisations"
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
            />
          </label>
          <label>
            Category
            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
            >
              <option value="">All categories</option>
              {COURSE_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>{category.label}</option>
              ))}
            </select>
          </label>
          <label>
            Delivery mode
            <select
              aria-label="Filter by delivery mode"
              value={filters.deliveryMode}
              onChange={(event) => setFilters((current) => ({ ...current, deliveryMode: event.target.value }))}
            >
              <option value="">All delivery modes</option>
              {DELIVERY_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>{mode.label}</option>
              ))}
            </select>
          </label>
        </section>

        {error && (
          <div
            style={{
              marginBottom: '14px',
              border: '1px solid var(--danger-border)',
              background: 'var(--danger-bg)',
              color: 'var(--danger-text)',
              borderRadius: '10px',
              padding: '10px 12px',
              fontSize: '0.85rem'
            }}
          >
            {error}
          </div>
        )}

        {visibleCourses.length === 0 ? (
          <div className="fh-empty">
            {courses.length === 0 ? 'No course posts yet.' : 'No courses match these filters. Try a different search.'}
          </div>
        ) : (
          <section aria-label="Available courses">
            {visibleCourses.map((course, index) => {
              const postState = course.engagement || {
                reactionsCount: 0,
                commentsCount: 0,
                reactedByMe: false,
                recentComments: []
              };

              const isDeadlinePassed = new Date() > new Date(course.applicationDeadline);
              const isFull = course.filledSlots >= course.totalSlots;
              const alreadyApplied = appliedCourseIds.has(course._id);
              const canApply = !alreadyApplied && !isDeadlinePassed && !isFull;
              const courseCoverImage = resolveImageUrl(course.coverImage);

              return (
                <article
                  key={course._id}
                  style={{
                    padding: '18px 0',
                    borderBottom: index === visibleCourses.length - 1 ? 'none' : '1px solid var(--border-color)',
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <Link
                      to={`/profiles/organisation/${course.organisation?._id}`}
                      aria-label={`View ${course.organisation?.name || 'Organisation'} profile`}
                      style={{ display: 'flex', flexShrink: 0, textDecoration: 'none' }}
                    >
                      {course.organisation?.logo ? (
                        <img
                          src={resolveImageUrl(course.organisation.logo)}
                          alt=""
                          style={{ width: '40px', height: '40px', borderRadius: '999px', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '999px',
                            background: 'var(--bg-section-alt)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-primary)',
                            fontWeight: 800
                          }}
                        >
                          {(course.organisation?.name || 'O').charAt(0).toUpperCase()}
                        </div>
                      )}
                    </Link>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link
                        to={`/profiles/organisation/${course.organisation?._id}`}
                        style={{
                          color: 'var(--text-primary)',
                          fontSize: '0.92rem',
                          fontWeight: 800,
                          textDecoration: 'none'
                        }}
                      >
                        {course.organisation?.name || 'Organisation'}
                      </Link>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                        {new Date(course.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <h2 style={{ color: 'var(--text-primary)', fontSize: '1.03rem', fontWeight: 800, marginBottom: '8px' }}>
                    {course.title}
                  </h2>

                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.65, marginBottom: '12px' }}>
                    {course.description}
                  </p>

                  {courseCoverImage && (
                    <Link
                      to={`/courses/${course._id}`}
                      style={{
                        display: 'block',
                        width: '100%',
                        margin: '0 0 12px',
                        aspectRatio: '16 / 9',
                        maxHeight: '520px',
                        overflow: 'hidden',
                        background: 'var(--bg-section-alt)',
                        textDecoration: 'none'
                      }}
                    >
                      <img
                        src={courseCoverImage}
                        alt={`${course.title} course cover`}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block'
                        }}
                      />
                    </Link>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      alignItems: 'center',
                      marginBottom: '12px'
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      {COURSE_CATEGORIES.find((category) => category.value === course.category)?.label || course.category}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>•</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      {course.location}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>•</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      Deadline: {new Date(course.applicationDeadline).toLocaleDateString()}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>•</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      {(course.deliveryMode || '').replace('_', ' ')}
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--border-color)'
                  }}>
                    <button
                      type="button"
                      onClick={() => handleToggleReaction(course._id)}
                      disabled={reactingCourseId === course._id}
                      style={{
                        border: '1px solid var(--border-color)',
                        background: postState.reactedByMe ? 'rgba(24, 119, 242, 0.16)' : 'transparent',
                        color: postState.reactedByMe ? 'var(--fb-blue)' : 'var(--text-secondary)',
                        borderRadius: '999px',
                        padding: '6px 12px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: reactingCourseId === course._id ? 'not-allowed' : 'pointer',
                        opacity: reactingCourseId === course._id ? 0.7 : 1
                      }}
                    >
                      {postState.reactedByMe ? 'Reacted' : 'React'} ({postState.reactionsCount})
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommentOpen((prev) => ({
                        ...prev,
                        [course._id]: !prev[course._id]
                      }))}
                      style={{
                        border: '1px solid var(--border-color)',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        borderRadius: '999px',
                        padding: '6px 12px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Comment ({postState.commentsCount})
                    </button>

                    {canApply ? (
                      <Link
                        to={`/courses/${course._id}`}
                        style={{
                          background: 'var(--fb-blue)',
                          color: 'var(--text-on-primary)',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          borderRadius: '999px',
                          padding: '6px 12px',
                          textDecoration: 'none'
                        }}
                      >
                        Apply
                      </Link>
                    ) : (
                      <span
                        style={{
                          border: '1px solid var(--border-color)',
                          color: alreadyApplied ? 'var(--fb-blue)' : 'var(--text-muted)',
                          borderRadius: '999px',
                          padding: '6px 12px',
                          fontSize: '0.82rem',
                          fontWeight: 700
                        }}
                      >
                        {alreadyApplied ? 'Applied' : isFull ? 'Full' : 'Closed'}
                      </span>
                    )}

                    <Link
                      to={`/courses/${course._id}`}
                      style={{
                        color: 'var(--fb-blue)',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        textDecoration: 'none'
                      }}
                    >
                      View Course -&gt;
                    </Link>
                    <ShareButton
                      url={`${window.location.origin}/courses/${course._id}`}
                      title={course.title}
                      text={course.description?.slice(0, 200)}
                      entityType="course"
                      entityId={course._id}
                      compact
                    />
                  </div>

                  {commentOpen[course._id] && (
                    <div style={{ marginTop: '12px' }}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                        <input
                          type="text"
                          value={commentDrafts[course._id] || ''}
                          onChange={(e) => setCommentDrafts((prev) => ({
                            ...prev,
                            [course._id]: e.target.value
                          }))}
                          placeholder="Write a comment"
                          style={{
                            flex: 1,
                            background: 'transparent',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            color: 'var(--text-primary)',
                            padding: '8px 10px',
                            fontSize: '0.85rem'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitComment(course._id)}
                          disabled={commentingCourseId === course._id}
                          style={{
                            border: 'none',
                            background: 'var(--fb-blue)',
                            color: 'var(--text-on-primary)',
                            borderRadius: '8px',
                            padding: '8px 12px',
                            fontSize: '0.82rem',
                            fontWeight: 800,
                            cursor: commentingCourseId === course._id ? 'not-allowed' : 'pointer',
                            opacity: commentingCourseId === course._id ? 0.7 : 1
                          }}
                        >
                          Post
                        </button>
                      </div>

                      {(postState.recentComments || []).length > 0 && (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          {postState.recentComments.map((comment) => (
                            <div
                              key={comment._id}
                              style={{ borderLeft: '2px solid var(--border-color)', paddingLeft: '10px' }}
                            >
                              <p style={{ color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 700 }}>
                                {comment.user?.fullName || 'User'}
                              </p>
                              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginTop: '2px' }}>
                                {comment.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}
        </section>

        <section aria-labelledby="youth-home-updates" style={{ marginTop: '28px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '12px',
            paddingBottom: '10px',
            borderBottom: '1px solid var(--border-color)'
          }}>
            <h2 id="youth-home-updates" style={{
              color: 'var(--text-primary)',
              fontSize: '1.2rem',
              fontWeight: 800
            }}>
              Latest Updates
            </h2>
            <Link to="/updates" style={{
              color: 'var(--fb-blue)',
              fontSize: '0.84rem',
              fontWeight: 700,
              textDecoration: 'none'
            }}>
              View all
            </Link>
          </div>

          {broadcastError ? (
            <p role="alert" style={{ color: 'var(--danger-text)', fontSize: '0.88rem', padding: '14px 0' }}>
              {broadcastError}
            </p>
          ) : broadcasts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', padding: '14px 0' }}>
              No updates yet.
            </p>
          ) : (
            broadcasts.map((broadcast, index) => (
              <article
                key={broadcast._id}
                style={{
                  padding: '18px 0',
                  borderBottom: index === broadcasts.length - 1 ? 'none' : '1px solid var(--border-color)'
                }}
              >
                <BroadcastAuthor author={broadcast.author} />
                <p style={{ color: 'var(--text-muted)', fontSize: '0.76rem', marginBottom: '6px' }}>
                  {new Date(broadcast.createdAt).toLocaleDateString()}
                </p>
                <h3 style={{
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                  fontWeight: 800,
                  marginBottom: '6px'
                }}>
                  {broadcast.title}
                </h3>
                <p style={{
                  color: 'var(--text-secondary)',
                  fontSize: '0.9rem',
                  lineHeight: 1.65,
                  whiteSpace: 'pre-wrap',
                  marginBottom: broadcast.image ? '12px' : 0
                }}>
                  {broadcast.message}
                </p>
                {broadcast.image && (
                  <img
                    src={resolveImageUrl(broadcast.image)}
                    alt={broadcast.title}
                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                    style={{
                      width: '100%',
                      maxHeight: '320px',
                      objectFit: 'cover',
                      marginBottom: '12px'
                    }}
                  />
                )}
                <ShareButton
                  url={`${window.location.origin}/updates`}
                  title={broadcast.title}
                  text={broadcast.message?.slice(0, 200)}
                  compact
                />
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  );
};

export default Home;