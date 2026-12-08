import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { useNotifications } from '../../context/NotificationContext';
import skillBridgeLogo from '../../assets/skillbridge logo.jpg';

const Icon = ({ name, active = false, size = 24 }) => {
  const fill = active ? 'currentColor' : 'none';
  const strokeWidth = active ? 2 : 1.8;
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true
  };

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-4V14h-5v7.5h-4A1.5 1.5 0 0 1 5 20Z" fill={fill} />
        </svg>
      );
    case 'book':
      return (
        <svg {...common}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21Z" fill={fill} />
          <path d="M4 5.5V21" />
        </svg>
      );
    case 'clipboard':
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="17" rx="2" fill={fill} />
          <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
          <path d="M9 11h6M9 15h4" stroke={active ? 'var(--text-on-primary)' : 'currentColor'} />
        </svg>
      );
    case 'bell':
      return (
        <svg {...common}>
          <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2.5h-15Z" fill={fill} />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill={fill} />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" fill={fill} />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" fill={fill} />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" fill={fill} />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.5" fill={fill} />
          <path d="M2.5 20c.5-3.5 3.3-5.5 6.5-5.5s6 2 6.5 5.5" fill={fill} />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16 14.5c2.6 0 4.5 1.6 5 4" />
        </svg>
      );
    case 'chat':
      return (
        <svg {...common}>
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" fill={fill} />
          <path d="M8 11h8M8 14h5" />
        </svg>
      );
    case 'trending':
      return (
        <svg {...common}>
          <path d="M3 17 9 11l4 4 8-8" />
          <path d="M14 7h7v7" />
        </svg>
      );
    case 'building':
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="1.5" fill={fill} />
          <path d="M9 8h2M13 8h2M9 12h2M13 12h2M9 16h2M13 16h2" stroke={active ? 'var(--text-on-primary)' : 'currentColor'} />
        </svg>
      );
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" fill={fill} />
          <path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7" fill={fill} />
        </svg>
      );
    case 'logout':
      return (
        <svg {...common}>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <path d="M10 17l-5-5 5-5" />
          <path d="M5 12h11" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" fill={fill} />
          <path d="M19.4 15a1 1 0 0 0 .2 1.1l.1.1a1 1 0 0 1 0 1.4l-1 1a1 1 0 0 1-1.4 0l-.1-.1a1 1 0 0 0-1.1-.2 1 1 0 0 0-.6.9V19a1 1 0 0 1-1 1h-1.4a1 1 0 0 1-1-1v-.2a1 1 0 0 0-.6-.9 1 1 0 0 0-1.1.2l-.1.1a1 1 0 0 1-1.4 0l-1-1a1 1 0 0 1 0-1.4l.1-.1a1 1 0 0 0 .2-1.1 1 1 0 0 0-.9-.6H5a1 1 0 0 1-1-1v-1.4a1 1 0 0 1 1-1h.2a1 1 0 0 0 .9-.6 1 1 0 0 0-.2-1.1l-.1-.1a1 1 0 0 1 0-1.4l1-1a1 1 0 0 1 1.4 0l.1.1a1 1 0 0 0 1.1.2 1 1 0 0 0 .6-.9V5a1 1 0 0 1 1-1h1.4a1 1 0 0 1 1 1v.2a1 1 0 0 0 .6.9 1 1 0 0 0 1.1-.2l.1-.1a1 1 0 0 1 1.4 0l1 1a1 1 0 0 1 0 1.4l-.1.1a1 1 0 0 0-.2 1.1 1 1 0 0 0 .9.6h.2a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1h-.2a1 1 0 0 0-.9.6Z" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      );
    default:
      return null;
  }
};

const Navbar = () => {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const { t } = useLanguage();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountControlRef = useRef(null);

  const getAccountPath = () => {
    if (['organisation', 'org_admin', 'staff', 'trainee'].includes(user?.role)) {
      return user.role === 'organisation' ? '/org/settings' : '/org/courses';
    }
    if (user?.role === 'admin') return '/admin/settings';
    return '/settings';
  };

  const youthLinks = [
    { label: t('nav.home'),         path: '/home',          icon: 'home' },
    { label: 'Discover Courses', path: '/courses', icon: 'book' },
    { label: 'My Applications', path: '/applications', icon: 'clipboard' },
    { label: 'My Courses', path: '/my-courses', icon: 'clipboard' },
    { label: 'Learning Progress', path: '/learning/progress', icon: 'trending' },
    { label: 'Schedule', path: '/learning/schedule', icon: 'clipboard' },
    { label: 'Attendance', path: '/learning/attendance', icon: 'clipboard' },
    { label: 'Certificates', path: '/learning/certificates', icon: 'book' },
    { label: 'Group Chats', path: '/group-chats', icon: 'chat' },
    { label: t('nav.notifications'), path: '/notifications', icon: 'bell' }
  ];

  const orgLinks = [
    { label: t('nav.dashboard'),    path: '/org/dashboard',    icon: 'grid' },
    { label: 'Analytics', path: '/org/analytics', icon: 'trending' },
    { label: t('nav.courses'),      path: '/org/courses',      icon: 'book' },
    { label: 'Applications', path: '/org/applications', icon: 'clipboard' },
    { label: 'Learners', path: '/org/learners', icon: 'users' },
    { label: 'Team', path: '/org/team', icon: 'users' },
    { label: 'Impact', path: '/org/impact', icon: 'trending' },
    { label: 'Attendance', path: '/org/attendance', icon: 'clipboard' },
    { label: 'Certificates', path: '/org/certificates', icon: 'book' },
    { label: 'Group Chats', path: '/org/group-chats', icon: 'chat' },
    { label: t('nav.notifications'), path: '/org/notifications', icon: 'bell' },
    { label: t('profile.helpSupport'),       path: '/org/impact',       icon: 'trending' }
  ];

  const traineeLinks = [
    { label: t('nav.courses'), path: '/org/courses', icon: 'book' },
    { label: 'Group Chats', path: '/org/group-chats', icon: 'chat' }
  ];

  const staffLinks = [
    { label: 'Instructor', path: '/instructor/dashboard', icon: 'grid' },
    { label: 'Classes', path: '/instructor/classes', icon: 'clipboard' },
    { label: 'Courses', path: '/org/courses', icon: 'book' },
    { label: 'Group Chats', path: '/org/group-chats', icon: 'chat' }
  ];

  const orgAdminLinks = [
    { label: t('nav.dashboard'), path: '/org/dashboard', icon: 'grid' },
    ...traineeLinks
  ];

  const adminLinks = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: 'grid', group: 'Overview' },
    { label: 'Analytics', path: '/admin/analytics', icon: 'trending', group: 'Overview' },
    { label: 'Learners', path: '/admin/users', icon: 'users', group: 'People and access' },
    { label: 'Organisations', path: '/admin/organisations', icon: 'building', group: 'Organisation management' },
    { label: 'Verification', path: '/admin/verification', icon: 'clipboard', group: 'Organisation management' },
    { label: 'Courses', path: '/admin/courses', icon: 'book', group: 'Learning management' },
    { label: 'Applications', path: '/admin/applications', icon: 'clipboard', group: 'Learning management' },
    { label: 'Learning activity', path: '/admin/learning', icon: 'trending', group: 'Learning management' },
    { label: 'Attendance', path: '/admin/attendance', icon: 'clipboard', group: 'Learning management' },
    { label: 'Certificates', path: '/admin/certificates', icon: 'book', group: 'Learning management' },
    { label: 'Reports', path: '/admin/reports', icon: 'chat', group: 'Platform operations' },
    { label: 'Notifications', path: '/admin/notifications', icon: 'bell', group: 'Platform operations' },
    { label: 'Announcements', path: '/admin/updates', icon: 'bell', group: 'Platform operations' },
    { label: 'Audit activity', path: '/admin/activity', icon: 'clipboard', group: 'Platform operations' }
  ];

  const links = user?.role === 'organisation'
    ? orgLinks
    : user?.role === 'org_admin'
    ? orgAdminLinks
    : user?.role === 'staff'
    ? staffLinks
    : user?.role === 'trainee'
    ? traineeLinks
    : user?.role === 'admin'
    ? adminLinks
    : youthLinks;
  const compactLinks = user?.role === 'youth'
    ? youthLinks.filter((link) => [
        '/home',
        '/courses',
        '/applications',
        '/my-courses',
        '/notifications'
      ].includes(link.path))
    : ['organisation', 'org_admin', 'staff', 'trainee'].includes(user?.role)
    ? orgLinks.filter((link) => [
        '/org/dashboard',
        '/org/courses',
        '/org/applications',
        '/org/group-chats',
        '/org/notifications'
      ].includes(link.path))
    : links;

  const homePath =
    user?.role === 'organisation' || user?.role === 'org_admin' ? '/org/dashboard' :
    user?.role === 'staff' ? '/instructor/dashboard' :
    user?.role === 'trainee' ? '/org/courses' :
    user?.role === 'admin' ? '/admin/dashboard' : '/home';

  const isActive = (path) => location.pathname === path
    || location.pathname.startsWith(`${path}/`)
    || (path === '/group-chats' && (
      location.pathname.startsWith('/group-chats/')
      || (location.pathname.startsWith('/courses/') && location.pathname.endsWith('/discussion'))
    ))
    || (['/group-chats', '/org/group-chats'].includes(path)
      && location.pathname.startsWith(`${path}/`));

  const activeLink = links.find(link => isActive(link.path));
  const currentLabel = activeLink?.label
    || (location.pathname.includes('/classroom') ? 'Classroom'
      : location.pathname.includes('/curriculum') ? 'Curriculum'
        : location.pathname.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') || 'Dashboard');
  const notificationLink = links.find(link => link.icon === 'bell' && link.path.includes('notifications'));
  const displayName = user?.fullName || user?.name || user?.email || 'Account';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();
  const roleLabel = (user?.role || 'learner').replace(/_/g, ' ');

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!accountControlRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const renderLink = (link, compact = false) => {
    const active = isActive(link.path);
    const isNotificationsLink = link === notificationLink;
    return (
      <Link
        key={link.path}
        to={link.path}
        onClick={() => {
          setAccountMenuOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={compact ? undefined : 'fh-nav-link'}
        aria-current={active ? 'page' : undefined}
        aria-label={link.label}
        title={sidebarCollapsed ? link.label : undefined}
      >
        {compact ? (
          <>
            <span className="fh-mobile-bottom-nav__icon">
              <Icon name={link.icon} active={active} size={20} />
              {isNotificationsLink && unreadCount > 0 && (
                <span className="fh-mobile-bottom-nav__badge">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </span>
            <span>{link.label}</span>
          </>
        ) : (
          <>
            <span className="fh-nav-link__icon">
              <Icon name={link.icon} active={active} size={19} />
            </span>
            <span className="fh-nav-link__label">{link.label}</span>
            {isNotificationsLink && unreadCount > 0 && (
              <span className="fh-icon-button__badge">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </>
        )}
      </Link>
    );
  };

  return (
    <div className={`fh-app-shell${sidebarCollapsed ? ' fh-app-shell--collapsed' : ''}`}>
      <aside className="fh-app-sidebar" aria-label="Workspace navigation">
        <div className="fh-sidebar-brand">
          <Link className="fh-sidebar-brand__link" to={homePath} aria-label="SkillBridge home">
            <img src={skillBridgeLogo} alt="" />
            <span>SkillBridge</span>
          </Link>
          <button
            type="button"
            className="fh-sidebar-toggle"
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-pressed={sidebarCollapsed}
            onClick={() => setSidebarCollapsed(value => !value)}
          >
            <Icon name="menu" size={18} />
          </button>
        </div>

        <div className="fh-sidebar-account">
          <span className="fh-sidebar-account__avatar" aria-hidden="true">{initials}</span>
          <span className="fh-sidebar-account__identity">
            <span className="fh-sidebar-account__name">{displayName}</span>
            <span className="fh-sidebar-account__role">{roleLabel}</span>
          </span>
        </div>

        <span className="fh-sidebar-section-label">Workspace</span>
        <nav className="fh-sidebar-navigation" aria-label="Main navigation">
          {user?.role === 'admin'
            ? ['Overview', 'People and access', 'Organisation management', 'Learning management', 'Platform operations'].map(group => (
                <div className="fh-sidebar-group" key={group}>
                  <span className="fh-sidebar-section-label">{group}</span>
                  {links.filter(link => link.group === group).map(link => renderLink(link))}
                </div>
              ))
            : links.map(link => renderLink(link))}
        </nav>

        <div className="fh-sidebar-footer">
          <Link
            className="fh-nav-link"
            to={getAccountPath()}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Account settings"
            title={sidebarCollapsed ? 'Account settings' : undefined}
          >
            <span className="fh-nav-link__icon"><Icon name="settings" size={19} /></span>
            <span className="fh-nav-link__label">Account settings</span>
          </Link>
        </div>
      </aside>

      <header className="fh-app-topbar">
        <Link className="fh-topbar-brand" to={homePath} aria-label="SkillBridge home">
          <img src={skillBridgeLogo} alt="" />
          <span>SkillBridge</span>
        </Link>
        <div className="fh-topbar-context">
          <span className="fh-topbar-context__title">{currentLabel}</span>
          <span className="fh-topbar-context__role">{roleLabel} workspace</span>
        </div>
        <div className="fh-topbar-actions">
          {notificationLink && (
            <Link
              to={notificationLink.path}
              className="fh-icon-button"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              title="Notifications"
            >
              <Icon name="bell" size={19} />
              {unreadCount > 0 && (
                <span className="fh-icon-button__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </Link>
          )}
          <div className="fh-account-control" ref={accountControlRef}>
            <button
              type="button"
              className="fh-user-button"
              aria-haspopup="true"
              aria-expanded={accountMenuOpen}
              aria-label={`${displayName}, account menu`}
              onClick={() => setAccountMenuOpen(open => !open)}
            >
              <span className="fh-user-avatar" aria-hidden="true">{initials}</span>
              <span className="fh-user-button__label">{displayName}</span>
              <span aria-hidden="true">⌄</span>
            </button>
            {accountMenuOpen && (
              <div className="fh-account-menu">
                <Link to={getAccountPath()} onClick={() => setAccountMenuOpen(false)}>
                  Account settings
                </Link>
              </div>
            )}
          </div>
        </div>
        <nav className="fh-tablet-navigation" aria-label="Main navigation">
          {compactLinks.map(link => {
            const active = isActive(link.path);
            return (
              <Link
                key={link.path}
                to={link.path}
                aria-current={active ? 'page' : undefined}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <Icon name={link.icon} active={active} size={17} />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="fh-nav-spacer" aria-hidden="true" />
      <nav className="fh-mobile-bottom-nav" aria-label="Main navigation">
        {compactLinks.map(link => renderLink(link, true))}
      </nav>
    </div>
  );
};

export default Navbar;
