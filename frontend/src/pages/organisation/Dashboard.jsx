import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getOrgCourses } from '../../services/courseService';
import { getOrgApplications } from '../../services/applicationService';
import { createOrgMember, getOrgDashboard } from '../../services/orgDashboardService';
import useAuth from '../../hooks/useAuth';

const Dashboard = () => {
  const { user } = useAuth();
  const canManageTeam = ['organisation', 'org_admin'].includes(user?.role);
  const [courses, setCourses] = useState([]);
  const [applications, setApplications] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [activeGroupChats, setActiveGroupChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('all');
  const [applicationCourseFilter, setApplicationCourseFilter] = useState('all');
  const [memberForm, setMemberForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'staff'
  });
  const [creatingMember, setCreatingMember] = useState(false);
  const [memberError, setMemberError] = useState('');
  const [memberNotice, setMemberNotice] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [coursesRes, appsRes] = await Promise.all([
          getOrgCourses(),
          getOrgApplications()
        ]);
        setCourses(coursesRes.data || []);
        setApplications(appsRes.data || []);
        if (canManageTeam) {
          const dashboardRes = await getOrgDashboard();
          setTeamMembers(dashboardRes.data?.teamMembers || []);
          setActiveGroupChats(dashboardRes.data?.activeGroupChats || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [canManageTeam]);

  const handleCreateMember = async (event) => {
    event.preventDefault();
    setCreatingMember(true);
    setMemberError('');
    setMemberNotice('');

    try {
      const response = await createOrgMember(memberForm);
      setTeamMembers((current) => [{
        ...response.data,
        _id: response.data.id
      }, ...current]);
      setMemberForm({ fullName: '', email: '', password: '', role: 'staff' });
      setMemberNotice('Team member created.');
    } catch (err) {
      setMemberError(err.response?.data?.message || 'Unable to create the team member.');
    } finally {
      setCreatingMember(false);
    }
  };

  if (loading) return <Loader />;

  const totalApplications = applications.length;
  const pendingApplications = applications.filter((a) => a.status === 'submitted').length;
  const publishedCourses = courses.filter((course) => course.status === 'published').length;
  const completedApplications = applications.filter((application) => application.completionStatus === 'completed').length;

  const statCards = [
    { label: 'Applications received', value: totalApplications, link: '/org/applications' },
    { label: 'Published courses', value: publishedCourses, link: '/org/courses' },
    { label: 'Completion records', value: completedApplications, link: '/org/impact' }
  ];

  const quickActions = [
    {
      title: 'Review Applications',
      desc: 'Shortlist, accept or reject applicants',
      link: '/org/applications',
      urgent: pendingApplications > 0
    },
    {
      title: 'Manage Courses',
      desc: 'Create, edit, publish and close courses',
      link: '/org/courses',
      urgent: false
    },
    {
      title: 'Course Analytics',
      desc: 'Track course and application performance',
      link: '/org/analytics',
      urgent: false
    },
    {
      title: 'Organisation Profile',
      desc: 'Update your organisation information',
      link: '/org/profile',
      urgent: false
    }
  ];

  const q = searchTerm.trim().toLowerCase();
  const filteredStatCards = q
    ? statCards.filter((item) => item.label.toLowerCase().includes(q))
    : statCards;
  const filteredActions = q
    ? quickActions.filter((item) => `${item.title} ${item.desc}`.toLowerCase().includes(q))
    : quickActions;
  const filteredApplications = applications.filter((application) => {
    const matchesStatus = applicationStatusFilter === 'all' || application.status === applicationStatusFilter;
    const courseId = application.course?._id || application.courseId;
    const matchesCourse = applicationCourseFilter === 'all'
      || String(courseId || '') === applicationCourseFilter;
    const searchableText = [
      application.youth?.fullName,
      application.course?.title,
      application.status?.replace(/_/g, ' ')
    ].filter(Boolean).join(' ').toLowerCase();
    const matchesSearch = !q || searchableText.includes(q);
    return matchesStatus && matchesCourse && matchesSearch;
  });
  const applicationStages = [
    { value: 'submitted', label: 'Submitted' },
    { value: 'under_review', label: 'Under review' },
    { value: 'shortlisted', label: 'Shortlisted' },
    { value: 'accepted', label: 'Accepted' }
  ];
  const memberFieldStyle = {
    width: '100%',
    minWidth: 0,
    padding: '10px 12px',
    background: 'var(--bg-section-alt)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px'
  };

  return (
    <div className="dashboard-shell dashboard-shell--green" style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      <div style={{
        background: 'linear-gradient(135deg, var(--bg-base) 0%, var(--workspace-accent-soft) 100%)',
        padding: '32px 20px 36px'
      }}>
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>
          <h1 style={{
            fontSize: 'clamp(1.4rem, 5vw, 1.6rem)',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: '6px',
            letterSpacing: '-0.3px'
          }}>
            Organisation Dashboard
          </h1>
          <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Hello {user?.name || 'Organisation'} - manage courses and applications in one place.
          </p>
        </div>
      </div>

      <div className="fh-container">
        <form
          className="dashboard-controls"
          aria-label="Organisation dashboard controls"
          onSubmit={(event) => {
            event.preventDefault();
            setSearchTerm(searchInput);
          }}
        >
          <label>
            Search applications
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Learner or course"
            />
          </label>
          <label>
            Application status
            <select
              value={applicationStatusFilter}
              onChange={(event) => setApplicationStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under review</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </label>
          <label>
            Course
            <select
              value={applicationCourseFilter}
              onChange={(event) => setApplicationCourseFilter(event.target.value)}
            >
              <option value="all">All courses</option>
              {courses.map((course) => (
                <option key={course._id} value={String(course._id)}>{course.title}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            style={{
              minHeight: '42px',
              border: 0,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--workspace-accent)',
              color: '#fff',
              fontWeight: 800,
              padding: '9px 16px'
            }}
          >
            Search
          </button>
        </form>

        <div className="dashboard-metric-grid" aria-label="Organisation summary">
          {filteredStatCards.map((stat) => (
            <Link key={stat.label} className="dashboard-metric-card" to={stat.link}>
              <span className="dashboard-metric-card__label">{stat.label}</span>
              <span className="dashboard-metric-card__value">{stat.value}</span>
            </Link>
          ))}
        </div>

        <section className="dashboard-workspace" aria-label="Application pipeline">
          <div className="dashboard-panel">
            <h2>Application pipeline</h2>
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
          </div>

          <div className="dashboard-panel">
            <div className="dashboard-table-heading">
              <div>
                <h2>Recent applications</h2>
                <p>{filteredApplications.length} matching record{filteredApplications.length === 1 ? '' : 's'}</p>
              </div>
              <Link to="/org/applications" style={{ color: 'var(--workspace-accent)', fontSize: '0.8rem', fontWeight: 800 }}>
                View all
              </Link>
            </div>
            {filteredApplications.length === 0 ? (
              <div className="dashboard-table-empty">No applications match these filters.</div>
            ) : (
              <div className="fh-data-table-wrap">
                <table className="fh-data-table">
                  <thead>
                    <tr>
                      <th scope="col">Learner</th>
                      <th scope="col">Course</th>
                      <th scope="col">Applied</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.slice(0, 8).map((application) => (
                      <tr key={application._id}>
                        <td>{application.youth?.fullName || 'Applicant'}</td>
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

        {canManageTeam && (
          <>
            <section style={{ marginBottom: '28px' }}>
              <h2 style={{
                fontSize: '1.2rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '14px'
              }}>
                Active Group Chats
              </h2>
              {activeGroupChats.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No active group chats yet.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {activeGroupChats.map((chat) => (
                    <Link
                      key={chat._id}
                      to={`/org/group-chats/${chat.courseId}`}
                      style={{ textDecoration: 'none' }}
                    >
                      <article style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '14px 0',
                        borderBottom: '1px solid var(--border-color)'
                      }}>
                        <div>
                          <h3 style={{ color: 'var(--text-primary)', fontSize: '0.95rem', fontWeight: 800 }}>
                            {chat.name}
                          </h3>
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '4px' }}>
                            {chat.participantCount} participants
                          </p>
                        </div>
                        <span style={{ color: 'var(--workspace-accent)', fontWeight: 800, whiteSpace: 'nowrap' }}>
                          Open →
                        </span>
                      </article>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section style={{ marginBottom: '28px' }}>
              <h2 style={{
                fontSize: '1.2rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '14px'
              }}>
                Organization Team
              </h2>
              <form
                onSubmit={handleCreateMember}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '10px',
                  marginBottom: '16px'
                }}
              >
                <input
                  required
                  aria-label="Team member name"
                  placeholder="Full name"
                  value={memberForm.fullName}
                  style={memberFieldStyle}
                  onChange={(event) => setMemberForm((current) => ({
                    ...current,
                    fullName: event.target.value
                  }))}
                />
                <input
                  required
                  type="email"
                  aria-label="Team member email"
                  placeholder="Email"
                  value={memberForm.email}
                  style={memberFieldStyle}
                  onChange={(event) => setMemberForm((current) => ({
                    ...current,
                    email: event.target.value
                  }))}
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  aria-label="Temporary password"
                  placeholder="Temporary password"
                  value={memberForm.password}
                  style={memberFieldStyle}
                  onChange={(event) => setMemberForm((current) => ({
                    ...current,
                    password: event.target.value
                  }))}
                />
                <select
                  aria-label="Team member role"
                  value={memberForm.role}
                  style={memberFieldStyle}
                  onChange={(event) => setMemberForm((current) => ({
                    ...current,
                    role: event.target.value
                  }))}
                >
                  <option value="staff">Staff</option>
                  <option value="trainee">Trainee</option>
                </select>
                <button
                  type="submit"
                  disabled={creatingMember}
                  style={{
                    border: 0,
                    borderRadius: '9px',
                    padding: '10px 14px',
                    color: 'var(--text-on-primary)',
                    background: 'var(--workspace-accent)',
                    fontWeight: 800,
                    cursor: creatingMember ? 'wait' : 'pointer'
                  }}
                >
                  {creatingMember ? 'Adding…' : 'Add team member'}
                </button>
              </form>
              {memberError && <p role="alert" style={{ color: 'var(--danger-text)', marginBottom: '10px' }}>{memberError}</p>}
              {memberNotice && <p role="status" style={{ color: 'var(--success-text)', marginBottom: '10px' }}>{memberNotice}</p>}
              {teamMembers.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No staff or trainees have been added yet.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {teamMembers.map((member) => (
                    <div
                      key={member._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '12px 0',
                        borderBottom: '1px solid var(--border-color)'
                      }}
                    >
                      <div>
                        <strong style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                          {member.fullName}
                        </strong>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '3px' }}>
                          {member.email}
                        </p>
                      </div>
                      <span style={{
                        color: member.isSuspended ? 'var(--danger-text)' : 'var(--text-secondary)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        textTransform: 'capitalize',
                        whiteSpace: 'nowrap'
                      }}>
                        {member.role}{member.isSuspended ? ' · Suspended' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <div>
          <h2 style={{
            fontSize: '1.2rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '20px'
          }}>
            Quick Actions
          </h2>

          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredActions.map((action, i) => (
              <Link key={i} to={action.link} style={{ textDecoration: 'none' }}>
                <div style={{
                  borderBottom: `1px solid ${action.urgent ? 'var(--workspace-accent)' : 'var(--border-color)'}`,
                  padding: '10px 0',
                  cursor: 'pointer',
                  transition: 'var(--transition)'
                }}>
                  <h3 style={{
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginBottom: '6px'
                  }}>
                    {action.title}
                    {action.urgent && (
                      <span style={{
                        marginLeft: '8px',
                        background: 'var(--workspace-accent)',
                        color: 'var(--text-on-primary)',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '20px'
                      }}>
                        Action needed
                      </span>
                    )}
                  </h3>
                  <p style={{
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)'
                  }}>
                    {action.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;