import { useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';
import ShareButton from '../../components/common/ShareButton';
import PublishedCourseCard from '../../components/common/PublishedCourseCard';
import useAuth from '../../hooks/useAuth';
import {
  getOrgDiscoverCourses,
  publishCourse,
  getCoursePublicationReadiness,
  closeCourse,
  archiveCourse,
  deleteCourse
} from '../../services/courseService';
import { followTarget, unfollowTarget } from '../../services/followService';
import useOrgCoursesQuery from '../../hooks/useOrgCoursesQuery';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';

const Courses = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const queryClient = useQueryClient();
  const canManageCourses = user?.role === 'organisation';
  const coursesQuery = useOrgCoursesQuery();
  const courses = coursesQuery.data?.data || [];
  const loading = coursesQuery.isPending;
  const [actionLoading, setActionLoading] = useState(null);
  const [activeTab, setActiveTab] = useState('mine');
  const [followingOnly, setFollowingOnly] = useState(false);
  const [followActionId, setFollowActionId] = useState('');
  const [followError, setFollowError] = useState('');
  const [courseStatusTab, setCourseStatusTab] = useState('all');
  const discoverQuery = useQuery({
    queryKey: queryKeys.private.organisationDiscoverCourses(userId),
    queryFn: ({ signal }) => getOrgDiscoverCourses({ signal }),
    enabled: Boolean(userId && activeTab === 'discover'),
    staleTime: 2 * 60 * 1000
  });
  const discoverCourses = discoverQuery.data?.data || [];
  const discoverLoading = discoverQuery.isPending;
  const discoverError = discoverQuery.isError
    ? discoverQuery.error?.response?.data?.message || 'Failed to load public courses.'
    : '';
  const coursesError = coursesQuery.isError
    ? coursesQuery.error?.response?.data?.message || 'Unable to load your courses.'
    : '';
  const refreshCourses = useCallback(() => Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.private.organisationCourses(userId)
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.private.organisationOverviewRoot(userId)
    }),
    queryClient.invalidateQueries({ queryKey: queryKeys.public.root })
  ]), [queryClient, userId]);

  const openDiscoverFeed = () => {
    setActiveTab('discover');
  };

  const handleFollowOrganisation = async (course) => {
    const organisationId = course.organisation?._id;
    if (!organisationId) return;

    setFollowActionId(organisationId);
    setFollowError('');
    try {
      if (course.isFollowed) {
        await unfollowTarget(organisationId, 'Organisation');
      } else {
        await followTarget(organisationId, 'Organisation');
      }
      await queryClient.invalidateQueries({
        queryKey: queryKeys.private.organisationDiscoverCourses(userId)
      });
    } catch (err) {
      setFollowError(err?.response?.data?.message || 'Unable to update organisation follow status.');
    } finally {
      setFollowActionId('');
    }
  };

  const handlePublish = async (id) => {
    setActionLoading(id + '_publish');
    try {
      const readinessResponse = await getCoursePublicationReadiness(id);
      const readiness = readinessResponse.data;
      if (!readiness.ready) {
        const detail = (readiness.issues || [])
          .map((issue) => `${issue.section}: ${issue.message}`)
          .join('\n');
        window.alert(`Course is not ready for publication.\n\n${detail}`);
        return;
      }
      const course = courses.find((item) => item._id === id);
      const confirmed = window.confirm(
        `Publish "${course?.title || 'this course'}"?\n\n`
        + `Delivery: ${course?.deliveryMode?.replace('_', ' ') || 'Not set'}\n`
        + `Application deadline: ${course?.applicationDeadline ? new Date(course.applicationDeadline).toLocaleDateString() : 'Not set'}\n`
        + `Curriculum: ${readiness.curriculumSummary.sections} section(s), ${readiness.curriculumSummary.lessons} lesson(s)`
      );
      if (!confirmed) return;
      await publishCourse(id);
      await refreshCourses();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleClose = async (id) => {
    if (!window.confirm('Close this course? Youth will no longer be able to apply.')) return;
    setActionLoading(id + '_close');
    try {
      await closeCourse(id);
      await refreshCourses();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleArchive = async (id) => {
    if (!window.confirm('Archive this course? It will no longer be publicly listed.')) return;
    setActionLoading(id + '_archive');
    try {
      await archiveCourse(id);
      await refreshCourses();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this course? This cannot be undone.')) return;
    setActionLoading(id + '_delete');
    try {
      await deleteCourse(id);
      await refreshCourses();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const groupedCourses = {
    published: courses.filter((course) => course.status === 'published'),
    draft: courses.filter((course) => course.status === 'draft'),
    closed: courses.filter((course) => course.status === 'closed'),
    archived: courses.filter((course) => course.status === 'archived'),
    cancelled: courses.filter((course) => course.status === 'cancelled')
  };

  const sectionConfig = [
    {
      key: 'all',
      title: 'All Courses',
      description: 'All courses owned by your organisation.',
      items: courses
    },
    {
      key: 'published',
      title: 'Published Courses',
      description: 'Visible to youth and currently accepting applications.',
      items: groupedCourses.published
    },
    {
      key: 'draft',
      title: 'Draft Courses',
      description: 'Not yet visible to youth. Publish when ready.',
      items: groupedCourses.draft
    },
    {
      key: 'closed',
      title: 'Closed Courses',
      description: 'Ended or manually closed courses.',
      items: groupedCourses.closed
    },
    {
      key: 'archived',
      title: 'Archived Courses',
      description: 'Retained organisational records that are not publicly listed.',
      items: groupedCourses.archived
    },
    {
      key: 'cancelled',
      title: 'Cancelled Courses',
      description: 'Legacy cancelled courses.',
      items: groupedCourses.cancelled
    }
  ];
  const visibleDiscoverCourses = discoverCourses.filter((course) => (
    !followingOnly || course.isFollowed
  ));

  if (loading) return <Loader />;

  return (
    <div style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      {/* Header */}
      <div className="fh-section-head">
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            <h1 style={{
              fontSize: '1.5rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              marginBottom: '4px'
            }}>
              Your Courses
            </h1>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Number of courses posted: {courses.length}
            </p>
          </div>
        </div>
      </div>

      <div className="fh-container org-course-page">
        {canManageCourses && <section
          aria-label="Create a course post"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            flexWrap: 'wrap',
            padding: '16px',
            marginBottom: '24px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            boxShadow: 'var(--card-shadow)'
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: '44px',
              height: '44px',
              flex: '0 0 44px',
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: 'var(--fb-blue-subtle)',
              color: 'var(--fb-blue)',
              fontSize: '1.5rem',
              fontWeight: 700
            }}
          >
            +
          </div>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '0.98rem', fontWeight: 800, marginBottom: '2px' }}>
              Share a course opportunity
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Create a course post for young people to discover and apply to.
            </p>
          </div>
          <Link to="/org/courses/new" className="fh-mobile-full" style={{ display: 'inline-block' }}>
            <Button className="fh-mobile-full">+ Post a Course</Button>
          </Link>
        </section>}

        <nav
          aria-label="Course views"
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '1px solid var(--border-color)',
            marginBottom: '20px'
          }}
        >
          <button
            type="button"
            aria-current={activeTab === 'mine' ? 'page' : undefined}
            onClick={() => setActiveTab('mine')}
            style={{
              padding: '10px 14px',
              background: 'transparent',
              color: activeTab === 'mine' ? 'var(--fb-blue)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'mine' ? '3px solid var(--fb-blue)' : '3px solid transparent',
              fontWeight: 800,
              fontSize: '0.88rem'
            }}
          >
            My courses
          </button>
          {canManageCourses && <button
            type="button"
            aria-current={activeTab === 'discover' ? 'page' : undefined}
            onClick={openDiscoverFeed}
            style={{
              padding: '10px 14px',
              background: 'transparent',
              color: activeTab === 'discover' ? 'var(--fb-blue)' : 'var(--text-secondary)',
              borderBottom: activeTab === 'discover' ? '3px solid var(--fb-blue)' : '3px solid transparent',
              fontWeight: 800,
              fontSize: '0.88rem'
            }}
          >
            Discover organisations
          </button>}
        </nav>

        {activeTab === 'discover' ? (
          <section aria-label="Public courses from other organisations">
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '14px'
            }}>
              <div>
                <h2 style={{ color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 800 }}>
                  Public course posts
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                  Follow other organisations or browse all their active published courses.
                </p>
              </div>
              <button
                type="button"
                aria-pressed={followingOnly}
                onClick={() => setFollowingOnly((current) => !current)}
                style={{
                  padding: '8px 12px',
                  border: '1px solid var(--border-color)',
                  borderRadius: '999px',
                  color: followingOnly ? 'var(--fb-blue)' : 'var(--text-secondary)',
                  background: followingOnly ? 'var(--fb-blue-subtle)' : 'var(--bg-card)',
                  fontWeight: 800,
                  fontSize: '0.8rem'
                }}
              >
                {followingOnly ? 'Following only' : 'All organisations'}
              </button>
            </div>

            {(discoverError || followError) && (
              <div role="alert" style={{
                marginBottom: '14px',
                border: '1px solid var(--danger-border)',
                background: 'var(--danger-bg)',
                color: 'var(--danger-text)',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '0.85rem'
              }}>
                {discoverError || followError}
              </div>
            )}

            {discoverLoading ? <Loader /> : visibleDiscoverCourses.length === 0 ? (
              <div className="fh-empty">
                {followingOnly
                  ? 'You are not following any organisations with active public courses yet.'
                  : 'No other organisations have active public courses right now.'}
              </div>
            ) : (
              <div className="org-course-grid">
                {visibleDiscoverCourses.map((course, index) => {
                  const organisationId = course.organisation?._id;
                  return (
                    <PublishedCourseCard
                      key={course._id}
                      course={course}
                      eagerImage={index < 4}
                      status="Published"
                      to={`/courses/${course._id}`}
                    >
                      {organisationId && (
                        <Link to={`/profiles/organisation/${organisationId}`}>Organisation</Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleFollowOrganisation(course)}
                        disabled={!organisationId || followActionId === organisationId}
                      >
                        {followActionId === organisationId ? 'Updating...' : course.isFollowed ? 'Following' : 'Follow'}
                      </button>
                      <ShareButton
                        url={`${window.location.origin}/courses/${course._id}`}
                        title={course.title}
                        text={course.description?.slice(0, 200)}
                        entityType="course"
                        entityId={course._id}
                        compact
                      />
                    </PublishedCourseCard>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
        <>
        {coursesError && <p className="learning-alert" role="alert">{coursesError}</p>}
        {canManageCourses && (
          <nav aria-label="Course status tabs" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
            {[
              ['all', 'All Courses'],
              ['draft', 'Drafts'],
              ['published', 'Published'],
              ['closed', 'Closed'],
              ['archived', 'Archived']
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-current={courseStatusTab === key ? 'page' : undefined}
                onClick={() => setCourseStatusTab(key)}
                style={{
                  minHeight: '38px',
                  padding: '8px 12px',
                  border: '1px solid var(--border-color)',
                  borderRadius: '999px',
                  background: courseStatusTab === key ? 'var(--fb-blue-subtle)' : 'var(--bg-card)',
                  color: courseStatusTab === key ? 'var(--fb-blue)' : 'var(--text-secondary)',
                  fontWeight: 800,
                  fontSize: '0.82rem'
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        {courses.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '64px 24px',
            color: 'var(--text-muted)'
          }}>
            <p style={{ fontSize: '1.1rem', marginBottom: '16px' }}>
              No courses posted yet
            </p>
            {canManageCourses && (
              <Link to="/org/courses/new">
                <Button>Post Your First Course</Button>
              </Link>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {sectionConfig.map((section) => {
              if (canManageCourses && courseStatusTab !== 'all' && section.key !== courseStatusTab) return null;
              if (section.items.length === 0) return null;

              return (
                <section key={section.key}>
                  <div style={{ marginBottom: '12px' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '4px' }}>
                      {section.title}
                    </h2>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {section.description}
                    </p>
                  </div>

                  <div className="org-course-grid">
                    {section.items.map((course, idx) => {
                      const isPublic = course.status === 'published'
                        && new Date(course.applicationDeadline) >= new Date();
                      return (
                        <PublishedCourseCard
                          key={course._id}
                          course={course}
                          eagerImage={idx === 0}
                          status={course.status}
                          to={`/org/courses/${course._id}`}
                        >
                          {canManageCourses && course.status !== 'published' && (
                            <Link to={`/org/courses/${course._id}/edit`}>
                              {course.status === 'draft' ? 'Continue Editing' : 'Manage'}
                            </Link>
                          )}
                          {canManageCourses && course.status === 'draft' && (
                            <>
                              <Link to={`/org/courses/${course._id}/preview`}>Preview</Link>
                              <button
                                type="button"
                                disabled={actionLoading === course._id + '_publish'}
                                onClick={() => handlePublish(course._id)}
                              >
                                {actionLoading === course._id + '_publish' ? 'Publishing...' : 'Publish'}
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading === course._id + '_delete'}
                                onClick={() => handleDelete(course._id)}
                              >
                                {actionLoading === course._id + '_delete' ? 'Deleting...' : 'Delete'}
                              </button>
                            </>
                          )}
                          {canManageCourses && course.status === 'published' && (
                            <>
                              {isPublic && (
                                <ShareButton
                                  url={`${window.location.origin}/courses/${course._id}`}
                                  title={course.title}
                                  text={course.description?.slice(0, 200)}
                                  entityType="course"
                                  entityId={course._id}
                                  compact
                                />
                              )}
                              <button
                                type="button"
                                disabled={actionLoading === course._id + '_close'}
                                onClick={() => handleClose(course._id)}
                              >
                                {actionLoading === course._id + '_close' ? 'Closing...' : 'Close'}
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading === course._id + '_archive'}
                                onClick={() => handleArchive(course._id)}
                              >
                                {actionLoading === course._id + '_archive' ? 'Archiving...' : 'Archive'}
                              </button>
                            </>
                          )}
                          {canManageCourses && course.status === 'closed' && (
                            <button
                              type="button"
                              disabled={actionLoading === course._id + '_archive'}
                              onClick={() => handleArchive(course._id)}
                            >
                              {actionLoading === course._id + '_archive' ? 'Archiving...' : 'Archive'}
                            </button>
                          )}
                        </PublishedCourseCard>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
};

export default Courses;