import { Link } from 'react-router-dom';

export const AdminPageHeader = ({ title, description, actions, eyebrow }) => (
  <div className="admin-page-header">
    <div>
      {eyebrow && <p className="admin-page-header__eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="admin-page-header__actions">{actions}</div>}
  </div>
);

export const AdminStatCard = ({ label, value, detail, to, tone = 'default' }) => {
  const content = (
    <>
      <span className="admin-stat-card__label">{label}</span>
      <strong className="admin-stat-card__value">{value ?? '—'}</strong>
      {detail && <span className="admin-stat-card__detail">{detail}</span>}
    </>
  );

  return to
    ? <Link className={`admin-stat-card admin-stat-card--${tone}`} to={to}>{content}</Link>
    : <div className={`admin-stat-card admin-stat-card--${tone}`}>{content}</div>;
};

export const AdminStatusBadge = ({ status, children }) => {
  const normalized = String(status || 'unknown').toLowerCase().replace(/[\s-]+/g, '_');
  return <span className={`admin-status admin-status--${normalized}`}>{children || status}</span>;
};

export const AdminEmptyState = ({ title = 'No records found', description, action }) => (
  <div className="admin-empty-state">
    <strong>{title}</strong>
    {description && <p>{description}</p>}
    {action}
  </div>
);

export const AdminErrorState = ({ message, onRetry }) => (
  <div className="admin-error-state" role="alert">
    <span>{message}</span>
    {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
  </div>
);

export const AdminLoadingState = ({ label = 'Loading records…' }) => (
  <div className="admin-loading-state" role="status">{label}</div>
);

export const AdminFilters = ({ children }) => (
  <div className="admin-controls" aria-label="Table controls">{children}</div>
);

export const AdminPagination = ({ page, pageCount, onPageChange }) => {
  if (pageCount <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label="Pagination">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
    </nav>
  );
};

