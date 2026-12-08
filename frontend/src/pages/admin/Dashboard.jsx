import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import api from '../../services/api';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [moderation, setModeration] = useState(null);
  const [posthog, setPosthog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [statsError, setStatsError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/admin/courses/stats');
        setStats(res.data.data);
      } catch (err) {
        console.error(err);
        setStatsError(err.response?.data?.message || 'Platform metrics could not be loaded.');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  useEffect(() => {
    api.get('/admin/analytics/users')
      .then((res) => setAnalytics(res.data.data))
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    api.get('/admin/analytics/moderation')
      .then((res) => setModeration(res.data.data))
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    api.get('/admin/analytics/posthog')
      .then((res) => setPosthog(res.data.data))
      .catch((err) => {
        console.error(err);
        setPosthog({ configured: false, error: true });
      });
  }, []);

  if (loading) return <Loader />;

  const statCards = [
    { label: 'Registered youth', value: stats?.totalYouth ?? '—', link: '/admin/users' },
    { label: 'Organisations', value: stats?.totalOrganisations ?? '—', link: '/admin/organisations' },
    { label: 'Published courses', value: stats?.publishedCourses ?? '—', link: '/admin/courses' },
    { label: 'Total courses', value: stats?.totalCourses ?? '—', link: '/admin/courses' },
    { label: 'Applications received', value: stats?.totalApplications ?? '—', link: '/admin/applications' },
    { label: 'Pending verifications', value: stats?.pendingOrganisations ?? '—', link: '/admin/verification' },
    /*
     * Keep a visible real-data fallback for the existing application metric.
     */
  ];

  const quickActions = [
    {
      title: 'Review Organisations',
      desc: `${stats?.pendingOrganisations ?? '—'} pending organisation approvals`,
      link: '/admin/organisations',
      urgent: (stats?.pendingOrganisations || 0) > 0,
      entity: 'organisations'
    },
    {
      title: 'Monitor Courses',
      desc: 'View and manage all posted courses',
      link: '/admin/courses',
      urgent: false,
      entity: 'courses'
    },
    {
      title: `Youth Profiles (${stats?.totalYouth || 0})`,
      desc: 'View and manage all youth profiles',
      link: '/admin/users',
      urgent: false,
      entity: 'users'
    },
    {
      title: `Organisations (${stats?.totalOrganisations || 0})`,
      desc: 'View and manage organisation profiles',
      link: '/admin/organisations',
      urgent: false,
      entity: 'organisations'
    }
  ];

  const q = searchTerm.trim().toLowerCase();
  const filteredActions = quickActions.filter((item) => {
    const matchesEntity = entityFilter === 'all' || item.entity === entityFilter;
    const matchesAction = actionFilter === 'all'
      || (actionFilter === 'needs-attention' ? item.urgent : !item.urgent);
    const matchesSearch = !q || `${item.title} ${item.desc}`.toLowerCase().includes(q);
    return matchesEntity && matchesAction && matchesSearch;
  });

  return (
    <div className="dashboard-shell dashboard-shell--green" style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      {/* Header */}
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
            Admin Dashboard
          </h1>
          <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            Platform overview and management
          </p>
        </div>
      </div>

      <div className="fh-container">

        <div className="dashboard-metric-grid" aria-label="Platform summary">
          {statCards.map((stat) => (
            <Link key={stat.label} className="dashboard-metric-card" to={stat.link}>
              <span className="dashboard-metric-card__label">{stat.label}</span>
              <span className="dashboard-metric-card__value">{stat.value}</span>
              {stat.sub && <span className="dashboard-metric-card__sub">{stat.sub}</span>}
            </Link>
          ))}
        </div>
        {statsError && (
          <div role="alert" className="dashboard-table-empty" style={{ marginBottom: '18px' }}>
            {statsError}
          </div>
        )}

        <form
          className="dashboard-controls"
          aria-label="Platform dashboard controls"
          onSubmit={(event) => {
            event.preventDefault();
            setSearchTerm(searchInput);
          }}
        >
          <label>
            Search actions
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search dashboard actions"
            />
          </label>
          <label>
            Workspace area
            <select value={entityFilter} onChange={(event) => setEntityFilter(event.target.value)}>
              <option value="all">All areas</option>
              <option value="users">Learners</option>
              <option value="organisations">Organisations</option>
              <option value="courses">Courses</option>
            </select>
          </label>
          <label>
            Action status
            <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)}>
              <option value="all">All actions</option>
              <option value="needs-attention">Needs attention</option>
              <option value="routine">Routine</option>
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

        {/* User Activity */}
        <UserActivityPanel analytics={analytics} />

        {/* Moderation Activity */}
        <ModerationPanel moderation={moderation} />

        {/* PostHog Insights */}
        <PostHogPanel posthog={posthog} />

        {/* Quick Actions */}
        <div>
          <h2 style={{
            fontSize: '1.2rem',
            fontWeight: '700',
            color: 'var(--text-primary)',
            marginBottom: '20px'
          }}>
            Quick Actions
          </h2>

          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredActions.map((action) => (
              <Link key={action.title} to={action.link} style={{ textDecoration: 'none' }}>
                <div className="dashboard-role-card" style={{
                  cursor: 'pointer',
                  transition: 'var(--transition)'
                }}>
                  <h3 style={{
                    fontSize: '0.95rem',
                    fontWeight: '700',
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

const TOKENS = {
  surface: 'var(--bg-card)',
  surfaceMuted: 'var(--bg-base)',
  border: 'var(--border-color)',
  borderStrong: 'var(--workspace-accent)',
  textPrimary: 'var(--text-primary)',
  textMuted: 'var(--text-secondary)',
  textDim: 'var(--text-muted)',
  accent: 'var(--workspace-accent)',
  success: 'var(--success-primary)',
  danger: 'var(--danger-primary)',
  radius: '8px'
};

const TREND_GLYPH = {
  up: { icon: '↑', color: TOKENS.success, label: 'Increasing' },
  down: { icon: '↓', color: TOKENS.danger, label: 'Declining' },
  steady: { icon: '–', color: TOKENS.textDim, label: 'Steady' }
};

const TrendBadge = ({ trend }) => {
  const t = TREND_GLYPH[trend?.direction] || TREND_GLYPH.steady;
  const pct = typeof trend?.changePct === 'number' ? trend.changePct : 0;
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      color: t.color,
      fontSize: '0.74rem',
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.04em'
    }}>
      <span>{t.icon}</span>
      <span>{pct > 0 ? `+${pct}` : pct}%</span>
      <span style={{ color: TOKENS.textDim, fontWeight: 600 }}>{t.label}</span>
    </span>
  );
};

const MetricTile = ({ label, value, sub, trend }) => (
  <div style={{
    background: TOKENS.surface,
    border: `1px solid ${TOKENS.border}`,
    borderRadius: TOKENS.radius,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minHeight: '108px'
  }}>
    <div style={{
      fontSize: '0.7rem',
      fontWeight: 700,
      color: TOKENS.textDim,
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }}>
      {label}
    </div>
    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: TOKENS.accent, lineHeight: 1 }}>
      {value}
    </div>
    {sub && (
      <div style={{ fontSize: '0.76rem', color: TOKENS.textMuted }}>
        {sub}
      </div>
    )}
    {trend && <TrendBadge trend={trend} />}
  </div>
);

const InfoRow = ({ label, value }) => (
  <div style={{
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '8px 0',
    borderBottom: `1px solid ${TOKENS.border}`
  }}>
    <span style={{ fontSize: '0.8rem', color: TOKENS.textMuted, fontWeight: 600 }}>{label}</span>
    <span style={{ fontSize: '0.92rem', color: TOKENS.textPrimary, fontWeight: 800 }}>{value}</span>
  </div>
);

const SubPanel = ({ title, children }) => (
  <div style={{
    background: TOKENS.surface,
    border: `1px solid ${TOKENS.border}`,
    borderRadius: TOKENS.radius,
    padding: '14px 16px'
  }}>
    <div style={{
      fontSize: '0.78rem',
      fontWeight: 800,
      color: TOKENS.textMuted,
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      marginBottom: '8px'
    }}>
      {title}
    </div>
    {children}
  </div>
);

const UserActivityPanel = ({ analytics }) => {
  const heading = (
    <div style={{ marginBottom: '14px' }}>
      <h2 style={{
        fontSize: '1.05rem',
        fontWeight: 800,
        color: TOKENS.textPrimary,
        margin: 0,
        letterSpacing: '-0.2px'
      }}>
        User Activity
      </h2>
      <p style={{ fontSize: '0.8rem', color: TOKENS.textDim, marginTop: '4px' }}>
        Growth, logins, applications and outbound shares.
      </p>
    </div>
  );

  if (!analytics) {
    return (
      <div style={{ marginBottom: '28px' }}>
        {heading}
        <div style={{
          background: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: TOKENS.radius,
          padding: '16px',
          color: TOKENS.textDim,
          fontSize: '0.86rem'
        }}>
          Loading metrics…
        </div>
      </div>
    );
  }

  const { users, logins, applications, shares } = analytics;

  return (
    <div style={{ marginBottom: '28px' }}>
      {heading}

      {/* Top row: primary metrics */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '10px',
        marginBottom: '12px'
      }}>
        <MetricTile
          label="Total users"
          value={users?.total ?? 0}
          sub={`${users?.newLast7d ?? 0} new · last 7d`}
          trend={users?.trend}
        />
        <MetricTile
          label="Active · 24h"
          value={logins?.last24h ?? 0}
          sub={`7d: ${logins?.last7d ?? 0} · 30d: ${logins?.last30d ?? 0}`}
        />
        <MetricTile
          label="Applications"
          value={applications?.total ?? 0}
          sub={`${applications?.last7d ?? 0} · last 7d`}
          trend={applications?.trend}
        />
        <MetricTile
          label="Shares out"
          value={shares?.total ?? 0}
          sub={`${shares?.last7d ?? 0} · last 7d`}
          trend={shares?.trend}
        />
      </div>

      {/* Secondary row: breakdowns */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '10px'
      }}>
        <SubPanel title="Login activity">
          <InfoRow label="Last 24 hours" value={logins?.last24h ?? 0} />
          <InfoRow label="Last 7 days" value={logins?.last7d ?? 0} />
          <InfoRow label="Last 30 days" value={logins?.last30d ?? 0} />
          <div style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 0'
          }}>
            <span style={{ fontSize: '0.8rem', color: TOKENS.textMuted, fontWeight: 600 }}>Never logged in</span>
            <span style={{ fontSize: '0.92rem', color: TOKENS.textPrimary, fontWeight: 800 }}>
              {logins?.neverLoggedIn ?? 0}
            </span>
          </div>
        </SubPanel>

        <SubPanel title="Growth window">
          <InfoRow label="New users · last 7d" value={users?.newLast7d ?? 0} />
          <InfoRow label="New users · prev 7d" value={users?.newPrev7d ?? 0} />
          <InfoRow label="Apps · last 7d" value={applications?.last7d ?? 0} />
          <div style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 0'
          }}>
            <span style={{ fontSize: '0.8rem', color: TOKENS.textMuted, fontWeight: 600 }}>Apps · prev 7d</span>
            <span style={{ fontSize: '0.92rem', color: TOKENS.textPrimary, fontWeight: 800 }}>
              {applications?.prev7d ?? 0}
            </span>
          </div>
        </SubPanel>

        <SubPanel title="Top share destinations">
          {Array.isArray(shares?.byTarget) && shares.byTarget.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {shares.byTarget.map((row) => (
                <span key={row.target} style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: TOKENS.textMuted,
                  background: TOKENS.surfaceMuted,
                  border: `1px solid ${TOKENS.border}`,
                  borderRadius: '999px',
                  padding: '4px 10px'
                }}>
                  {row.target} · <span style={{ color: TOKENS.accent }}>{row.count}</span>
                </span>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '0.82rem', color: TOKENS.textDim }}>
              No shares recorded yet.
            </div>
          )}
        </SubPanel>
      </div>
    </div>
  );
};

const formatWhen = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diff = Date.now() - d.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return d.toLocaleDateString();
};

const ModerationPanel = ({ moderation }) => {
  const heading = (
    <div style={{ marginBottom: '14px' }}>
      <h2 style={{
        fontSize: '1.05rem',
        fontWeight: 800,
        color: TOKENS.textPrimary,
        margin: 0,
        letterSpacing: '-0.2px'
      }}>
        Organisation Moderation
      </h2>
      <p style={{ fontSize: '0.8rem', color: TOKENS.textDim, marginTop: '4px' }}>
        Approvals, suspensions and reinstatement requests.
      </p>
    </div>
  );

  if (!moderation) {
    return (
      <div style={{ marginBottom: '28px' }}>
        {heading}
        <div style={{
          background: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: TOKENS.radius,
          padding: '16px',
          color: TOKENS.textDim,
          fontSize: '0.86rem'
        }}>
          Loading metrics…
        </div>
      </div>
    );
  }

  const { orgs, approvals, suspensions, recent } = moderation;

  return (
    <div style={{ marginBottom: '28px' }}>
      {heading}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '10px',
        marginBottom: '12px'
      }}>
        <MetricTile
          label="Pending review"
          value={orgs?.byStatus?.pending ?? 0}
          sub={`${orgs?.total ?? 0} total orgs`}
        />
        <MetricTile
          label="Approved · 7d"
          value={approvals?.last7d ?? 0}
          sub={`prev 7d: ${approvals?.prev7d ?? 0}`}
          trend={approvals?.trend}
        />
        <MetricTile
          label="Suspended · 7d"
          value={suspensions?.last7d ?? 0}
          sub={`prev 7d: ${suspensions?.prev7d ?? 0}`}
          trend={suspensions?.trend}
        />
        <MetricTile
          label="Reinstatement pending"
          value={orgs?.pendingReinstatement ?? 0}
          sub={`${orgs?.byStatus?.suspended ?? 0} suspended`}
        />
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '10px'
      }}>
        <SubPanel title="Status breakdown">
          <InfoRow label="Pending" value={orgs?.byStatus?.pending ?? 0} />
          <InfoRow label="Approved" value={orgs?.byStatus?.approved ?? 0} />
          <InfoRow label="Rejected" value={orgs?.byStatus?.rejected ?? 0} />
          <div style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 0'
          }}>
            <span style={{ fontSize: '0.8rem', color: TOKENS.textMuted, fontWeight: 600 }}>Suspended</span>
            <span style={{ fontSize: '0.92rem', color: TOKENS.textPrimary, fontWeight: 800 }}>
              {orgs?.byStatus?.suspended ?? 0}
            </span>
          </div>
        </SubPanel>

        <SubPanel title="Recently approved">
          {Array.isArray(recent?.approved) && recent.approved.length > 0 ? (
            recent.approved.map((row) => (
              <InfoRow key={row.id} label={row.name} value={formatWhen(row.at)} />
            ))
          ) : (
            <div style={{ fontSize: '0.82rem', color: TOKENS.textDim }}>No approvals yet.</div>
          )}
        </SubPanel>

        <SubPanel title="Recently suspended">
          {Array.isArray(recent?.suspended) && recent.suspended.length > 0 ? (
            recent.suspended.map((row) => (
              <InfoRow key={row.id} label={row.name} value={formatWhen(row.at)} />
            ))
          ) : (
            <div style={{ fontSize: '0.82rem', color: TOKENS.textDim }}>No suspensions yet.</div>
          )}
        </SubPanel>
      </div>
    </div>
  );
};

const PostHogPanel = ({ posthog }) => {
  const [funnelFocus, setFunnelFocus] = useState('views');
  const heading = (
    <div style={{ marginBottom: '14px' }}>
      <h2 style={{
        fontSize: '1.05rem',
        fontWeight: 800,
        color: TOKENS.textPrimary,
        margin: 0,
        letterSpacing: '-0.2px'
      }}>
        PostHog Insights
      </h2>
      <p style={{ fontSize: '0.8rem', color: TOKENS.textDim, marginTop: '4px' }}>
        Live event data from PostHog &middot; last 14&ndash;30 days.
      </p>
    </div>
  );

  if (!posthog) {
    return (
      <div style={{ marginBottom: '28px' }}>
        {heading}
        <div style={{
          background: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: TOKENS.radius,
          padding: '16px',
          color: TOKENS.textDim,
          fontSize: '0.86rem'
        }}>
          Loading metrics&hellip;
        </div>
      </div>
    );
  }

  if (!posthog.configured) {
    return (
      <div style={{ marginBottom: '28px' }}>
        {heading}
        <div style={{
          background: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: TOKENS.radius,
          padding: '16px',
          color: TOKENS.textMuted,
          fontSize: '0.86rem'
        }}>
          {posthog.error
            ? 'PostHog query failed. Check the backend logs.'
            : (posthog.hint || 'Set POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_API_KEY in Backend/.env to enable live PostHog insights.')}
        </div>
      </div>
    );
  }

  const { dailyEvents = [], topCourses = [], conversion = {}, topAdmins = [] } = posthog;

  const totals = dailyEvents.reduce((acc, row) => {
    acc[row.event] = (acc[row.event] || 0) + (row.count || 0);
    return acc;
  }, {});
  const funnelStages = [
    { key: 'views', label: 'Course views', value: conversion.views ?? 0 },
    { key: 'applications', label: 'Applications', value: conversion.applies ?? 0 },
    { key: 'conversion', label: 'View-to-apply rate', value: conversion.ratePct == null ? '—' : `${conversion.ratePct}%` }
  ];
  const selectedFunnelStage = funnelStages.find((stage) => stage.key === funnelFocus);

  return (
    <div style={{ marginBottom: '28px' }}>
      {heading}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '10px',
        marginBottom: '12px'
      }}>
        <MetricTile
          label="Org regs · 14d"
          value={totals['org registered'] || 0}
          sub="event: org registered"
        />
        <MetricTile
          label="Youth regs · 14d"
          value={totals['youth registered'] || 0}
          sub="event: youth registered"
        />
        <MetricTile
          label="Course views · 14d"
          value={totals['course viewed'] || 0}
          sub="event: course viewed"
        />
        <MetricTile
          label="View to apply"
          value={`${conversion.ratePct ?? 0}%`}
          sub={`${conversion.applies ?? 0} / ${conversion.views ?? 0} · 30d`}
        />
      </div>

      <div className="dashboard-workspace">
        <section className="dashboard-panel" aria-label="Course application funnel">
          <h2>Application funnel · 30 days</h2>
          <div className="dashboard-funnel">
            {funnelStages.map((stage) => (
              <button
                key={stage.key}
                type="button"
                className="dashboard-funnel__step"
                aria-pressed={funnelFocus === stage.key}
                onClick={() => setFunnelFocus(stage.key)}
              >
                <span className="dashboard-funnel__label">{stage.label}</span>
                <span className="dashboard-funnel__value">{stage.value}</span>
              </button>
            ))}
          </div>
          <p style={{ color: TOKENS.textDim, fontSize: '0.78rem', margin: '12px 0 0' }}>
            Selected: {selectedFunnelStage?.label}. The displayed figures come from configured PostHog events.
          </p>
        </section>

        <section className="dashboard-panel" aria-label="Platform course analytics">
          <div className="dashboard-table-heading">
            <div>
              <h2>
                {funnelFocus === 'views'
                  ? 'Top courses by views'
                  : funnelFocus === 'applications'
                    ? 'Application activity'
                    : 'Conversion summary'}
              </h2>
              <p>{funnelFocus === 'views' ? 'Recorded in the last 30 days' : 'Platform-level analytics'}</p>
            </div>
          </div>
          {funnelFocus === 'views' && topCourses.length > 0 ? (
            <div className="fh-data-table-wrap">
              <table className="fh-data-table">
                <thead>
                  <tr>
                    <th scope="col">Course</th>
                    <th scope="col">Views</th>
                  </tr>
                </thead>
                <tbody>
                  {topCourses.map((row, index) => (
                    <tr key={`${row.course}-${index}`}>
                      <td>{row.course}</td>
                      <td>{row.views}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : funnelFocus === 'views' ? (
            <div className="dashboard-table-empty">No course-view events have been recorded.</div>
          ) : (
            <div className="dashboard-table-empty">
              Per-course application records are not available in the current analytics response.
            </div>
          )}
        </section>
      </div>

      <SubPanel title="Most active admins (30d)">
        {topAdmins.length > 0 ? (
          <div className="fh-data-table-wrap">
            <table className="fh-data-table">
              <thead>
                <tr>
                  <th scope="col">Administrator</th>
                  <th scope="col">Recorded actions</th>
                </tr>
              </thead>
              <tbody>
                {topAdmins.map((row, index) => (
                  <tr key={`${row.email}-${index}`}>
                    <td>{row.email}</td>
                    <td>{row.actions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ fontSize: '0.82rem', color: TOKENS.textDim }}>
            No admin moderation events yet.
          </div>
        )}
      </SubPanel>
    </div>
  );
};

export default Dashboard;