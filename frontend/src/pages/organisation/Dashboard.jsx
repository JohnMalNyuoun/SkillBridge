import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useAuth from '../../hooks/useAuth';
import {
  downloadOrgDashboardReport,
  getOrgDashboard,
  getOrgDashboardOverview
} from '../../services/orgDashboardService';
import useOrgApplicationsQuery from '../../hooks/useOrgApplicationsQuery';
import useOrgCoursesQuery from '../../hooks/useOrgCoursesQuery';
import { resolveImageUrl } from '../../utils/imageUrl';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';
import './Dashboard.css';

const stages = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'In review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'accepted', label: 'Accepted' }
];

const courseDeliveryTypes = {
  in_person: 'physical',
  online: 'online',
  hybrid: 'hybrid'
};

const quickLinks = [
  { label: 'Courses', description: 'Manage programmes and delivery', to: '/org/courses' },
  { label: 'Learners', description: 'View enrolled and active learners', to: '/org/learners' },
  { label: 'Attendance', description: 'Review class participation', to: '/org/attendance' },
  { label: 'Certificates', description: 'Issue and verify achievements', to: '/org/certificates' },
  { label: 'Impact', description: 'Review learner outcomes', to: '/org/impact' },
  { label: 'Team', description: 'Manage staff and trainees', to: '/org/team' },
  { label: 'Analytics', description: 'Explore course performance', to: '/org/analytics' },
  { label: 'Settings', description: 'Update workspace preferences', to: '/org/settings' }
];

const formatDate = (value, options = { year: 'numeric', month: 'short', day: 'numeric' }) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString(undefined, options);
};

const formatDateTime = (value) => {
  if (!value) return 'Date not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date not set'
    : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const isApplicationInPeriod = (application, reportingPeriod) => {
  const start = reportingPeriod?.start ? new Date(reportingPeriod.start) : null;
  const end = reportingPeriod?.end ? new Date(reportingPeriod.end) : null;
  if (!start || !end) return true;
  const appliedAt = application.createdAt ? new Date(application.createdAt) : null;
  return Boolean(appliedAt && !Number.isNaN(appliedAt.getTime()) && appliedAt >= start && appliedAt < end);
};

const toIsoDate = (date) => date.toISOString().slice(0, 10);

const getInitialDateRange = () => {
  const today = new Date();
  const from = new Date(today);
  from.setDate(today.getDate() - 29);
  return { from: toIsoDate(from), to: toIsoDate(today) };
};

const Dashboard = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);
  const canManageTeam = ['organisation', 'org_admin'].includes(user?.role);
  const canCreateCourse = user?.role === 'organisation';
  const [reportError, setReportError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportFormat, setReportFormat] = useState('pdf');
  const [period, setPeriod] = useState('30d');
  const [customRange, setCustomRange] = useState(getInitialDateRange);
  const [courseFilter, setCourseFilter] = useState('all');
  const [deliveryType, setDeliveryType] = useState('all');
  const [applicationStatus, setApplicationStatus] = useState('all');
  const [search, setSearch] = useState('');

  const reportingParams = useMemo(() => ({
    period,
    courseId: courseFilter,
    deliveryType,
    ...(period === 'custom' ? { from: customRange.from, to: customRange.to } : {})
  }), [period, courseFilter, deliveryType, customRange]);

  const coursesQuery = useOrgCoursesQuery();
  const applicationsQuery = useOrgApplicationsQuery();
  const workspaceQuery = useQuery({
    queryKey: queryKeys.private.organisationWorkspace(userId),
    queryFn: ({ signal }) => getOrgDashboard(undefined, { signal }),
    enabled: Boolean(userId && canManageTeam),
    staleTime: 60 * 1000
  });
  const customRangeValid = period !== 'custom'
    || Boolean(customRange.from && customRange.to && customRange.from <= customRange.to);
  const overviewQuery = useQuery({
    queryKey: queryKeys.private.organisationOverview(userId, reportingParams),
    queryFn: ({ signal }) => getOrgDashboardOverview(reportingParams, { signal }),
    enabled: Boolean(userId && customRangeValid),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000
  });
  const courses = coursesQuery.data?.data || [];
  const applications = applicationsQuery.data?.data || [];
  const groupChats = workspaceQuery.data?.data?.activeGroupChats || [];
  const overview = overviewQuery.data?.data || null;
  const loading = coursesQuery.isPending
    || applicationsQuery.isPending
    || (canManageTeam && workspaceQuery.isPending);
  const overviewLoading = overviewQuery.isFetching;
  const pageError = coursesQuery.isError
    ? coursesQuery.error?.response?.data?.message || 'Unable to load organisation courses.'
    : applicationsQuery.isError
      ? applicationsQuery.error?.response?.data?.message || 'Unable to load organisation applications.'
      : workspaceQuery.isError
        ? workspaceQuery.error?.response?.data?.message || 'Unable to load organisation workspace.'
        : '';
  const overviewError = overviewQuery.isError
    ? overviewQuery.error?.response?.data?.message
      || 'Unable to load impact and operations metrics.'
    : '';

  const handleDownloadReport = async () => {
    setReporting(true);
    setReportError('');
    try {
      const file = await downloadOrgDashboardReport({ ...reportingParams, format: reportFormat });
      const fileUrl = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = fileUrl;
      anchor.download = `skillbridge-impact-${toIsoDate(new Date())}.${reportFormat}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (error) {
      let message = error?.response?.data?.message;
      if (error?.response?.data instanceof Blob) {
        try {
          const responseBody = JSON.parse(await error.response.data.text());
          message = responseBody.message;
        } catch {
          message = '';
        }
      }
      setReportError(message || 'Unable to generate the report. Try again.');
    } finally {
      setReporting(false);
    }
  };

  if (loading) return <Loader message="Loading your organisation dashboard..." />;

  const summary = overview?.summary;
  const customRangeInvalid = period === 'custom'
    && (!customRange.from || !customRange.to || customRange.from > customRange.to);
  const dashboardOverviewError = customRangeInvalid
    ? 'Choose a valid custom date range.'
    : overviewError;
  const organizationName = overview?.organization?.name || user?.name || 'Your organisation';
  const organizationLogo = overview?.organization?.logo
    ? resolveImageUrl(overview.organization.logo)
    : '';
  const statusLabel = overview?.organization?.status === 'approved'
    ? 'Approved organization'
    : `Organization ${overview?.organization?.status || 'status unavailable'}`;
  const pipelineApplications = applications.filter((application) => {
    const applicationCourseId = String(application.course?._id || application.course || '');
    const selectedCourse = courses.find((course) => String(course._id) === applicationCourseId);
    const matchesCourse = courseFilter === 'all' || applicationCourseId === courseFilter;
    const matchesDelivery = deliveryType === 'all'
      || courseDeliveryTypes[selectedCourse?.deliveryMode] === deliveryType;
    return matchesCourse && matchesDelivery && isApplicationInPeriod(application, overview?.reportingPeriod);
  });
  const filteredApplications = pipelineApplications.filter((application) => {
    const matchesStatus = applicationStatus === 'all' || application.status === applicationStatus;
    const searchable = [
      application.youth?.fullName,
      application.course?.title,
      application.status?.replace(/_/g, ' ')
    ].filter(Boolean).join(' ').toLowerCase();
    return matchesStatus && searchable.includes(search.trim().toLowerCase());
  });
  const maxMonthlyCount = Math.max(1, ...(overview?.monthlyBeneficiaries || []).map((item) => item.count));
  const visibleCourses = (overview?.courses || []).slice(0, 6);
  const upcomingSessions = overview?.upcomingSessions || [];
  const summaryCards = [
    {
      label: 'Unique learners reached',
      value: summary?.beneficiariesReached ?? '—',
      note: `${summary?.newBeneficiaries ?? '—'} new in ${overview?.reportingPeriod?.label || 'this period'}`,
      to: '/org/learners',
      tone: 'reach'
    },
    {
      label: 'Courses in operation',
      value: summary?.courses?.ongoing ?? '—',
      note: `${summary?.classes?.upcoming ?? '—'} upcoming class sessions`,
      to: '/org/courses',
      tone: 'operations'
    },
    {
      label: 'Learners completing courses',
      value: summary?.completedLearners ?? '—',
      note: `${summary?.certificates?.issued ?? '—'} valid certificates issued`,
      to: '/org/impact',
      tone: 'outcomes'
    }
  ];

  return (
    <div className="fh-page org-command">
      <Navbar />
      <header className="org-command__hero">
        <div className="org-command__hero-inner">
          <div className="org-command__identity">
            {organizationLogo ? (
              <img className="org-command__logo" src={organizationLogo} alt={`${organizationName} logo`} />
            ) : (
              <div className="org-command__logo org-command__logo--fallback" aria-hidden="true">
                {organizationName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <p className="org-command__eyebrow">Organization workspace</p>
              <h1>{organizationName}</h1>
              <p className="org-command__welcome">
                Operations and impact overview for {formatDate(new Date())}.
              </p>
            </div>
          </div>
          <div className="org-command__hero-actions">
            <span className={`org-command__approval ${overview?.organization?.status === 'approved' ? 'is-approved' : ''}`}>
              {statusLabel}
            </span>
            {canCreateCourse && <Link className="org-command__primary-button" to="/org/courses/new">Create a course</Link>}
          </div>
        </div>
      </header>

      <main className="org-command__main">
        {pageError && (
          <div className="org-command__alert" role="alert">
            <span>{pageError}</span>
            <button
              type="button"
              onClick={() => {
                void Promise.all([
                  coursesQuery.refetch(),
                  applicationsQuery.refetch(),
                  ...(canManageTeam ? [workspaceQuery.refetch()] : [])
                ]);
              }}
            >
              Retry
            </button>
          </div>
        )}
        {dashboardOverviewError && <p className="org-command__alert" role="alert">{dashboardOverviewError}</p>}

        <section className="org-command__controls" aria-label="Dashboard and report filters">
          <div className="org-command__controls-title">
            <div>
              <p className="org-command__eyebrow">Reporting controls</p>
              <h2>Refine your overview</h2>
            </div>
            {!customRangeInvalid && overviewLoading && <span className="org-command__loading">Updating metrics</span>}
          </div>
          <div className="org-command__control-grid">
            <label>
              Reporting period
              <select value={period} onChange={(event) => setPeriod(event.target.value)}>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="365d">Last 12 months</option>
                <option value="custom">Custom range</option>
              </select>
            </label>
            <label>
              Course
              <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>
                <option value="all">All courses</option>
                {courses.map((course) => (
                  <option key={course._id} value={String(course._id)}>{course.title}</option>
                ))}
              </select>
            </label>
            <label>
              Delivery type
              <select value={deliveryType} onChange={(event) => setDeliveryType(event.target.value)}>
                <option value="all">All delivery types</option>
                <option value="physical">Physical</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </label>
            <label className="org-command__search">
              Search applications
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Learner or course"
              />
            </label>
            <label>
              Application status
              <select value={applicationStatus} onChange={(event) => setApplicationStatus(event.target.value)}>
                <option value="all">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">In review</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
            </label>
          </div>
          {period === 'custom' && (
            <div className="org-command__date-range">
              <label>
                From
                <input
                  type="date"
                  value={customRange.from}
                  onChange={(event) => setCustomRange((range) => ({ ...range, from: event.target.value }))}
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  value={customRange.to}
                  onChange={(event) => setCustomRange((range) => ({ ...range, to: event.target.value }))}
                />
              </label>
            </div>
          )}
        </section>

        <section className="org-command__metrics" aria-label="Organization impact summary">
          {summaryCards.map((card) => (
            <Link to={card.to} className={`org-command__metric org-command__metric--${card.tone}`} key={card.label}>
              <span className="org-command__metric-label">{card.label}</span>
              <strong>{card.value}</strong>
              <span className="org-command__metric-note">{card.note}</span>
            </Link>
          ))}
        </section>

        <section className="org-command__primary-grid">
          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Application journey</p>
                <h2>Application pipeline</h2>
              </div>
              <Link to="/org/applications">Manage applications</Link>
            </div>
            <div className="org-command__funnel">
              {stages.map((stage) => {
                const count = pipelineApplications.filter((application) => application.status === stage.value).length;
                const selected = applicationStatus === stage.value;
                return (
                  <button
                    className={`org-command__funnel-step${selected ? ' is-selected' : ''}`}
                    type="button"
                    key={stage.value}
                    aria-pressed={selected}
                    onClick={() => setApplicationStatus((current) => current === stage.value ? 'all' : stage.value)}
                  >
                    <span>{stage.label}</span>
                    <strong>{count}</strong>
                  </button>
                );
              })}
            </div>
            <div className="org-command__small-stats">
              <div><span>Applications in period</span><strong>{pipelineApplications.length}</strong></div>
              <div><span>Accepted enrollments</span><strong>{summary?.acceptedEnrollments ?? '—'}</strong></div>
              <div><span>Course completion rate</span><strong>{summary?.outcomes?.completionRate === null || summary?.outcomes?.completionRate === undefined ? 'Not available' : `${summary.outcomes.completionRate}%`}</strong></div>
            </div>
          </article>

          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Latest records</p>
                <h2>Recent applications</h2>
              </div>
              <Link to="/org/applications">View all</Link>
            </div>
            {filteredApplications.length === 0 ? (
              <div className="org-command__empty">No applications match these filters.</div>
            ) : (
              <div className="org-command__table-wrap">
                <table className="org-command__table">
                  <thead>
                    <tr><th>Learner</th><th>Course</th><th>Applied</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {filteredApplications.slice(0, 7).map((application) => (
                      <tr key={application._id}>
                        <td>{application.youth?.fullName || 'Applicant'}</td>
                        <td>{application.course?.title || 'Course application'}</td>
                        <td>{formatDate(application.createdAt)}</td>
                        <td><span className={`org-command__status org-command__status--${application.status || 'unknown'}`}>{(application.status || 'Unknown').replace(/_/g, ' ')}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </section>

        <section className="org-command__secondary-grid">
          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Delivery and outcomes</p>
                <h2>Course performance</h2>
              </div>
              <Link to="/org/courses">View courses</Link>
            </div>
            {visibleCourses.length === 0 ? (
              <div className="org-command__empty">No course records match the selected filters.</div>
            ) : (
              <div className="org-command__course-list">
                {visibleCourses.map((course) => (
                  <div className="org-command__course" key={course.id}>
                    <div className="org-command__course-heading">
                      <div>
                        <Link to={`/org/courses/${course.id}`}>{course.title}</Link>
                        <p>{course.instructorName} · {course.deliveryMode.replace(/_/g, ' ')}</p>
                      </div>
                      <span className={`org-command__status org-command__status--${course.status}`}>{course.status}</span>
                    </div>
                    <div className="org-command__progress-meta">
                      <span>{course.completedEnrollments} of {course.enrollments} accepted enrollments completed</span>
                      <strong>{course.completionRate === null ? 'Not available' : `${course.completionRate}%`}</strong>
                    </div>
                    <div className="org-command__progress-track" role="progressbar" aria-label={`${course.title} completion`} aria-valuenow={course.completionRate || 0} aria-valuemin="0" aria-valuemax="100">
                      <span style={{ width: `${course.completionRate || 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {(overview?.courses?.length || 0) > visibleCourses.length && (
              <Link className="org-command__panel-link" to="/org/courses">See all {overview.courses.length} courses</Link>
            )}
          </article>

          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Learning schedule</p>
                <h2>Upcoming class sessions</h2>
              </div>
              <Link to="/org/attendance">Attendance</Link>
            </div>
            {upcomingSessions.length === 0 ? (
              <div className="org-command__empty">
                <strong>No upcoming sessions</strong>
                <span>Scheduled classes will appear here when they are recorded.</span>
              </div>
            ) : (
              <div className="org-command__session-list">
                {upcomingSessions.map((session) => (
                  <div className="org-command__session" key={session.id}>
                    <div className="org-command__session-date">{formatDate(session.startAt, { month: 'short', day: 'numeric' })}</div>
                    <div className="org-command__session-copy">
                      <strong>{session.title}</strong>
                      <span>{session.courseTitle} · {session.deliveryType}</span>
                      <span>{formatDateTime(session.startAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="org-command__session-totals">
              <span>In progress <strong>{summary?.classes?.ongoing ?? '—'}</strong></span>
              <span>Completed <strong>{summary?.classes?.completed ?? '—'}</strong></span>
              <span>Attendance <strong>{summary?.attendance?.rate === null || summary?.attendance?.rate === undefined ? 'Not available' : `${summary.attendance.rate}%`}</strong></span>
            </div>
          </article>
        </section>

        <section className="org-command__tertiary-grid">
          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Learner growth</p>
                <h2>New beneficiaries by month</h2>
              </div>
              <span className="org-command__subtle-tag">Unique learners</span>
            </div>
            <div className="org-command__chart" role="img" aria-label="Unique learner growth over the last six months">
              {(overview?.monthlyBeneficiaries || []).map((item) => (
                <div className="org-command__chart-column" key={`${item.month}-${item.year}`}>
                  <span>{item.count}</span>
                  <div className="org-command__chart-track">
                    <i style={{ height: `${item.count ? Math.max(10, (item.count / maxMonthlyCount) * 100) : 0}%` }} />
                  </div>
                  <small>{item.month}</small>
                </div>
              ))}
            </div>
            <p className="org-command__footnote">Counts are distinct learner accounts at their first recorded accepted enrollment.</p>
          </article>

          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Workforce and achievements</p>
                <h2>Organization capacity</h2>
              </div>
              <Link to="/org/team">Manage team</Link>
            </div>
            <div className="org-command__capacity-grid">
              <div><strong>{summary?.team?.totalMembers ?? '—'}</strong><span>Team members</span></div>
              <div><strong>{summary?.team?.staff ?? '—'}</strong><span>Staff</span></div>
              <div><strong>{summary?.team?.instructors ?? '—'}</strong><span>Assigned instructors</span></div>
              <div><strong>{summary?.team?.trainees ?? '—'}</strong><span>Trainees</span></div>
              <div><strong>{summary?.certificates?.issued ?? '—'}</strong><span>Valid certificates</span></div>
              <div><strong>{summary?.outcomes?.outcomeFormsSubmittedInPeriod ?? '—'}</strong><span>Outcome forms in period</span></div>
            </div>
            <p className="org-command__footnote">Team figures reflect created staff and trainee accounts plus distinct assigned instructors.</p>
          </article>
        </section>

        <section className="org-command__bottom-grid">
          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Recorded events</p>
                <h2>Recent activity</h2>
              </div>
              <Link to="/org/impact">Impact records</Link>
            </div>
            {(overview?.recentActivity || []).length === 0 ? (
              <div className="org-command__empty">No recent course, class, completion, or certificate activity is recorded.</div>
            ) : (
              <ul className="org-command__activity-list">
                {overview.recentActivity.map((activity, index) => (
                  <li key={`${activity.type}-${activity.date}-${index}`}>
                    <span className="org-command__activity-mark" aria-hidden="true" />
                    <div><strong>{activity.label}</strong><time>{formatDate(activity.date)}</time></div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="org-command__panel">
            <div className="org-command__section-heading">
              <div>
                <p className="org-command__eyebrow">Workspaces</p>
                <h2>Quick access</h2>
              </div>
            </div>
            <div className="org-command__links">
              {quickLinks.map((item) => (
                <Link to={item.to} key={item.to}>
                  <strong>{item.label}</strong>
                  <span>{item.description}</span>
                </Link>
              ))}
            </div>
            {canManageTeam && groupChats.length > 0 && (
              <div className="org-command__group-chats">
                <h3>Active group chats</h3>
                {groupChats.slice(0, 3).map((chat) => (
                  <Link key={chat._id} to={`/org/group-chats/${chat.courseId}`}>
                    <span>{chat.name}</span>
                    <small>{chat.participantCount} participants</small>
                  </Link>
                ))}
              </div>
            )}
          </article>
        </section>

        {canManageTeam && (
          <section className="org-command__report-panel" aria-label="Download impact report">
            <div>
              <p className="org-command__eyebrow">Evidence-based reporting</p>
              <h2>Download an impact report</h2>
              <p>Exports use the selected period, course, and delivery filters. Learner names and contact details are excluded.</p>
              {reportError && <p className="org-command__report-error" role="alert">{reportError}</p>}
            </div>
            <div className="org-command__report-actions">
              <label>
                Format
                <select value={reportFormat} onChange={(event) => setReportFormat(event.target.value)}>
                  <option value="pdf">PDF summary</option>
                  <option value="xlsx">Excel workbook</option>
                  <option value="csv">CSV course data</option>
                </select>
              </label>
              <button type="button" onClick={handleDownloadReport} disabled={reporting || !overview || customRangeInvalid}>
                {reporting ? 'Preparing report' : 'Download report'}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
