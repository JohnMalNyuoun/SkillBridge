import { Link } from 'react-router-dom';

export const OrgPageHeader = ({ title, description, eyebrow, actions }) => (
  <header className="org-page-header">
    <div>
      {eyebrow && <p className="org-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="org-page-header__actions">{actions}</div>}
  </header>
);

export const OrgStatCard = ({ label, value, detail, to }) => {
  const content = (
    <>
      <span className="org-stat-card__label">{label}</span>
      <strong className="org-stat-card__value">{value ?? '—'}</strong>
      {detail && <span className="org-stat-card__detail">{detail}</span>}
    </>
  );
  return to
    ? <Link className="org-stat-card" to={to}>{content}</Link>
    : <div className="org-stat-card">{content}</div>;
};

export const OrgStatusBadge = ({ status }) => (
  <span className={`org-status org-status--${String(status || 'unknown').toLowerCase().replace(/[\s-]+/g, '_')}`}>
    {String(status || 'unknown').replace(/_/g, ' ')}
  </span>
);

export const OrgEmptyState = ({ title, description, to, actionLabel }) => (
  <section className="org-empty-state">
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {to && <Link className="org-primary-button" to={to}>{actionLabel || 'Continue'}</Link>}
  </section>
);

export const OrgFilters = ({ children }) => (
  <div className="org-controls" aria-label="Organisation filters">{children}</div>
);

export const OrgPagination = ({ page, pageCount, onPageChange }) => {
  if (pageCount <= 1) return null;
  return (
    <nav className="org-pagination" aria-label="Pagination">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</button>
    </nav>
  );
};
