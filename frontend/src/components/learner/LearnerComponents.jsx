import { Link } from 'react-router-dom';

export const LearnerPageHeader = ({ title, description, actions, eyebrow }) => (
  <header className="learner-page-header">
    <div>
      {eyebrow && <p className="learner-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {actions && <div className="learner-page-header__actions">{actions}</div>}
  </header>
);

export const LearnerStatCard = ({ label, value, detail, to }) => {
  const content = (
    <>
      <span className="learner-stat-card__label">{label}</span>
      <strong className="learner-stat-card__value">{value}</strong>
      {detail && <span className="learner-stat-card__detail">{detail}</span>}
    </>
  );
  return to
    ? <Link className="learner-stat-card" to={to}>{content}</Link>
    : <div className="learner-stat-card">{content}</div>;
};

export const LearnerStatusBadge = ({ status }) => {
  const label = String(status || 'submitted').replace(/_/g, ' ');
  return <span className={`learner-status learner-status--${status}`}>{label}</span>;
};

export const LearnerEmptyState = ({ title, description, to, actionLabel }) => (
  <section className="learner-empty-state">
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {to && <Link className="learner-primary-button" to={to}>{actionLabel || 'Continue'}</Link>}
  </section>
);
