import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';
import { shortlistApplicant, acceptApplicant, rejectApplicant } from '../../services/applicationService';
import useOrgApplicationsQuery from '../../hooks/useOrgApplicationsQuery';
import useOrgCoursesQuery from '../../hooks/useOrgCoursesQuery';
import useAuth from '../../hooks/useAuth';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import { resolveImageUrl } from '../../utils/imageUrl';

const Applications = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const queryClient = useQueryClient();
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);
  const [shortlistForm, setShortlistForm] = useState({
    shortlistNote: '',
    nextStep: {
      type: 'in_person',
      location: '',
      scheduledAt: ''
    }
  });
  const [rejectForm, setRejectForm] = useState({ rejectionReason: '' });
  const [modal, setModal] = useState(null);
  const [filterCourse, setFilterCourse] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const applicationParams = useMemo(() => ({
    ...(filterCourse ? { courseId: filterCourse } : {}),
    ...(filterStatus ? { status: filterStatus } : {})
  }), [filterCourse, filterStatus]);
  const applicationsQuery = useOrgApplicationsQuery(applicationParams);
  const coursesQuery = useOrgCoursesQuery();
  const applications = applicationsQuery.data?.data || [];
  const courses = coursesQuery.data?.data || [];
  const loading = applicationsQuery.isPending || coursesQuery.isPending;
  const queryError = applicationsQuery.isError
    ? applicationsQuery.error?.response?.data?.message || 'Unable to load applications.'
    : coursesQuery.isError
      ? coursesQuery.error?.response?.data?.message || 'Unable to load courses.'
      : '';
  const refreshApplications = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationApplicationsRoot(userId)
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationWorkspace(userId)
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationOverviewRoot(userId)
      })
    ]);
  };

  const handleShortlist = async () => {
    setActionLoading('shortlist');
    try {
      await shortlistApplicant(selectedApp._id, {
        shortlistNote: shortlistForm.shortlistNote,
        nextStep: {
          type: shortlistForm.nextStep.type,
          location: shortlistForm.nextStep.location,
          scheduledAt: shortlistForm.nextStep.scheduledAt
        }
      });
      setModal(null);
      setSelectedApp(null);
      await refreshApplications();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleAccept = async (id) => {
    if (!window.confirm('Accept this applicant?')) return;
    setActionLoading(id + '_accept');
    try {
      await acceptApplicant(id);
      await refreshApplications();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    setActionLoading('reject');
    try {
      await rejectApplicant(selectedApp._id, {
        rejectionReason: rejectForm.rejectionReason
      });
      setModal(null);
      setSelectedApp(null);
      await refreshApplications();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <Loader />;

  const groupedApplications = applications.reduce((groups, application) => {
    const courseId = String(
      application.course?._id
      || application.courseId
      || (typeof application.course === 'string' ? application.course : '')
    );
    const courseTitle = application.course?.title || 'Course not specified';
    const key = courseId || courseTitle;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        courseTitle,
        applications: []
      });
    }
    groups.get(key).applications.push(application);
    return groups;
  }, new Map());

  const courseGroups = [...groupedApplications.values()]
    .sort((left, right) => left.courseTitle.localeCompare(right.courseTitle));
  const pendingReviewCount = applications.filter((application) =>
    ['submitted', 'under_review'].includes(application.status)
  ).length;

  return (
    <div style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      {/* Header */}
      <div className="fh-section-head">
        <div>
          <h1 style={{
            fontSize: '1.5rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '4px'
          }}>
            Applications
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
            Review and manage all applications to your courses
          </p>
        </div>
      </div>

      <div className="fh-container">
        {queryError && (
          <p className="learning-alert" role="alert">{queryError}</p>
        )}

        {/* Filters */}
        <div style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '24px'
        }}>
          <select
            value={filterCourse}
            onChange={(e) => setFilterCourse(e.target.value)}
            style={{
              padding: '10px 14px',
              fontSize: '0.85rem',
              color: 'var(--text-primary)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius)',
              minWidth: '200px'
            }}
          >
            <option value="">All Courses</option>
            {courses.map(c => (
              <option key={c._id} value={c._id}>{c.title}</option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              padding: '10px 14px',
              fontSize: '0.85rem',
              color: 'var(--text-primary)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius)',
              minWidth: '160px'
            }}
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
          </select>

          <span style={{
            marginLeft: 'auto',
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            alignSelf: 'center'
          }}>
            {applications.length} application{applications.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div
          aria-label="Application summary"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '12px',
            marginBottom: '20px'
          }}
        >
          {[
            { label: 'Total applications', value: applications.length },
            { label: 'Courses', value: courseGroups.length },
            { label: 'Pending review', value: pendingReviewCount }
          ].map((metric) => (
            <div
              key={metric.label}
              style={{
                minWidth: 0,
                border: '1px solid var(--border-color)',
                borderLeft: '4px solid var(--color-forest)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-card)',
                padding: '14px'
              }}
            >
              <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 700 }}>
                {metric.label}
              </p>
              <strong style={{ color: 'var(--color-forest)', fontSize: '1.35rem' }}>
                {metric.value}
              </strong>
            </div>
          ))}
        </div>

        {/* Applications List */}
        {applications.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '64px 24px',
            color: 'var(--text-muted)'
          }}>
            <p style={{ fontSize: '1.1rem' }}>No applications yet</p>
          </div>
        ) : (
          <div>
            {courseGroups.map(courseGroup => {
              const statusCounts = courseGroup.applications.reduce((counts, application) => {
                counts[application.status] = (counts[application.status] || 0) + 1;
                return counts;
              }, {});
              const coursePendingCount = (statusCounts.submitted || 0) + (statusCounts.under_review || 0);
              return (
                <section
                  key={courseGroup.key}
                  aria-labelledby={`course-applications-${courseGroup.key}`}
                  style={{
                    marginBottom: '18px',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-card)',
                    overflow: 'hidden'
                  }}
                >
                  <header
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      borderBottom: '1px solid var(--border-color)',
                      background: 'var(--color-mint)',
                      padding: '14px 16px'
                    }}
                  >
                    <div>
                      <p style={{ color: 'var(--color-forest)', fontSize: '0.72rem', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Course
                      </p>
                      <h2
                        id={`course-applications-${courseGroup.key}`}
                        style={{ color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 850 }}
                      >
                        {courseGroup.courseTitle}
                      </h2>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="fh-status-tag">
                        {courseGroup.applications.length} applicant{courseGroup.applications.length === 1 ? '' : 's'}
                      </span>
                      {coursePendingCount > 0 && (
                        <span className="fh-status-tag">{coursePendingCount} pending review</span>
                      )}
                      {statusCounts.shortlisted && (
                        <span className="fh-status-tag">{statusCounts.shortlisted} shortlisted</span>
                      )}
                      {statusCounts.accepted && (
                        <span className="fh-status-tag">{statusCounts.accepted} accepted</span>
                      )}
                    </div>
                  </header>
                  <div style={{ padding: '0 16px' }}>
                    {courseGroup.applications.map(app => {
              const applicantName = app.youth?.fullName || 'Applicant';
              const applicantInitial = applicantName.charAt(0).toUpperCase();
              const canReview = app.status === 'submitted' || app.status === 'under_review';
              const canAccept = app.status === 'shortlisted';

              return (
                <div key={app._id} data-testid="application-row" style={{
                  padding: '16px 0',
                  borderBottom: '1px solid var(--border-color)'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {app.youth?.photo ? (
                        <img
                          src={resolveImageUrl(app.youth.photo)}
                          alt={`${applicantName} profile`}
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '50%',
                            objectFit: 'cover',
                            flexShrink: 0
                          }}
                        />
                      ) : (
                        <div style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '50%',
                          background: 'var(--fb-blue-subtle)',
                          color: 'var(--fb-blue)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '1.1rem',
                          flexShrink: 0
                        }}>
                          {applicantInitial}
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          flexWrap: 'wrap'
                        }}>
                          <h3 style={{
                            fontSize: '1rem',
                            fontWeight: 800,
                            color: 'var(--text-primary)',
                            margin: 0
                          }}>
                            <Link
                              to={`/profiles/youth/${app.youth?._id}`}
                              style={{ color: 'inherit', textDecoration: 'none' }}
                            >
                              {applicantName}
                            </Link>
                          </h3>
                          {app.status !== 'submitted' && (
                            <span className={`fh-badge fh-badge-${app.status}`}>
                              {app.status.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <p style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-muted)',
                          overflowWrap: 'anywhere',
                          margin: '3px 0 0'
                        }}>
                          {[app.youth?.email, app.youth?.communityType?.replace('_', ' ')]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <p style={{
                          fontSize: '0.82rem',
                          color: 'var(--fb-blue)',
                          fontWeight: 700,
                          margin: '7px 0 0'
                        }}>
                          {app.course?.title || 'Course application'}
                        </p>
                        <p style={{
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                          margin: '2px 0 0'
                        }}>
                          Applied {new Date(app.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {app.answers && app.answers.length > 0 && (
                    <details style={{ marginTop: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '10px' }}>
                      <summary style={{
                        color: 'var(--fb-blue)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}>
                        Review application answers ({app.answers.length})
                      </summary>
                      <div style={{
                        borderLeft: '2px solid var(--border-color)',
                        padding: '8px 0 2px 12px',
                        marginTop: '8px'
                      }}>
                        {app.answers.map((a, i) => (
                          <div key={i} style={{ marginBottom: i < app.answers.length - 1 ? '12px' : 0 }}>
                            <p style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                              marginBottom: '4px',
                              textTransform: 'uppercase'
                            }}>
                              {a.question}
                            </p>
                            <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                              {a.answer || '—'}
                            </p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  {app.status === 'shortlisted' && app.nextStep?.type && (
                    <div style={{
                      background: 'var(--fb-blue-subtle)',
                      borderLeft: '3px solid var(--fb-blue)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginTop: '12px',
                      fontSize: '0.82rem',
                      color: 'var(--fb-blue)'
                    }}>
                      Next step: {app.nextStep.type} ·{' '}
                      {app.nextStep.location} ·{' '}
                      {app.nextStep.scheduledAt &&
                        new Date(app.nextStep.scheduledAt).toLocaleString()
                      }
                    </div>
                  )}

                  {canReview ? (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '8px',
                      marginTop: '14px'
                    }}>
                      <Button
                        onClick={() => {
                          setSelectedApp(app);
                          setModal('shortlist');
                        }}
                        fullWidth
                        style={{ minWidth: 0, minHeight: '42px', fontSize: '0.86rem', padding: '8px 6px', borderRadius: '8px' }}
                      >
                        Shortlist
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSelectedApp(app);
                          setModal('reject');
                        }}
                        fullWidth
                        style={{
                          minWidth: 0,
                          minHeight: '42px',
                          fontSize: '0.86rem',
                          padding: '8px 6px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : canAccept ? (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '8px',
                      marginTop: '14px'
                    }}>
                      <Button
                        loading={actionLoading === app._id + '_accept'}
                        onClick={() => handleAccept(app._id)}
                        fullWidth
                        style={{ minWidth: 0, minHeight: '42px', fontSize: '0.86rem', padding: '8px 6px', borderRadius: '8px' }}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSelectedApp(app);
                          setModal('reject');
                        }}
                        fullWidth
                        style={{
                          minWidth: 0,
                          minHeight: '42px',
                          fontSize: '0.86rem',
                          padding: '8px 6px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)'
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : null}
                    </div>
                    );
                  })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Shortlist Modal */}
      {modal === 'shortlist' && selectedApp && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '24px'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius)',
            padding: '32px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
          }}>
            <h2 style={{
              fontSize: '1.1rem',
              fontWeight: '700',
              color: 'var(--text-primary)',
              marginBottom: '6px'
            }}>
              Shortlist {selectedApp.youth?.fullName}
            </h2>
            <p style={{
              fontSize: '0.85rem',
              color: 'var(--text-muted)',
              marginBottom: '24px'
            }}>
              Add next step details for the applicant
            </p>

            <div style={{ marginBottom: '16px' }}>
              <label style={{
                display: 'block',
                fontSize: '0.85rem',
                fontWeight: '600',
                color: 'var(--text-secondary)',
                marginBottom: '6px'
              }}>
                Interview Type
              </label>
              <select
                value={shortlistForm.nextStep.type}
                onChange={(e) => setShortlistForm({
                  ...shortlistForm,
                  nextStep: { ...shortlistForm.nextStep, type: e.target.value }
                })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius)',
                  marginBottom: '12px'
                }}
              >
                <option value="in_person">In Person</option>
                <option value="online">Online</option>
              </select>

              <input
                type="text"
                placeholder="Location or meeting link"
                value={shortlistForm.nextStep.location}
                onChange={(e) => setShortlistForm({
                  ...shortlistForm,
                  nextStep: { ...shortlistForm.nextStep, location: e.target.value }
                })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius)',
                  marginBottom: '12px'
                }}
              />

              <input
                type="datetime-local"
                value={shortlistForm.nextStep.scheduledAt}
                onChange={(e) => setShortlistForm({
                  ...shortlistForm,
                  nextStep: { ...shortlistForm.nextStep, scheduledAt: e.target.value }
                })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius)',
                  marginBottom: '12px'
                }}
              />

              <textarea
                placeholder="Internal note (optional)"
                value={shortlistForm.shortlistNote}
                onChange={(e) => setShortlistForm({
                  ...shortlistForm,
                  shortlistNote: e.target.value
                })}
                rows={2}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius)',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <Button
                fullWidth
                loading={actionLoading === 'shortlist'}
                onClick={handleShortlist}
              >
                Confirm Shortlist
              </Button>
              <Button
                fullWidth
                variant="outline"
                onClick={() => { setModal(null); setSelectedApp(null); }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {modal === 'reject' && selectedApp && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '24px'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius)',
            padding: '32px',
            width: '100%',
            maxWidth: '440px',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
          }}>
            <h2 style={{
              fontSize: '1.1rem',
              fontWeight: '700',
              color: 'var(--text-primary)',
              marginBottom: '6px'
            }}>
              Reject {selectedApp.youth?.fullName}
            </h2>
            <p style={{
              fontSize: '0.85rem',
              color: 'var(--text-muted)',
              marginBottom: '24px'
            }}>
              Provide a reason so the applicant understands
            </p>

            <textarea
              placeholder="Reason for rejection"
              value={rejectForm.rejectionReason}
              onChange={(e) => setRejectForm({ rejectionReason: e.target.value })}
              rows={3}
              style={{
                width: '100%',
                padding: '12px 14px',
                fontSize: '0.9rem',
                color: 'var(--text-primary)',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius)',
                resize: 'vertical',
                marginBottom: '20px'
              }}
            />

            <div style={{ display: 'flex', gap: '12px' }}>
              <Button
                fullWidth
                variant="danger"
                loading={actionLoading === 'reject'}
                onClick={handleReject}
              >
                Confirm Reject
              </Button>
              <Button
                fullWidth
                variant="outline"
                onClick={() => { setModal(null); setSelectedApp(null); }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Applications;