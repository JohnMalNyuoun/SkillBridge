import { Link } from 'react-router-dom';
import PublicSiteLayout from '../components/PublicSiteLayout';
import useAuth from '../hooks/useAuth';
import './publicPages.css';

const NotFound = () => {
  const { user } = useAuth();

  const recoveryPath = user?.role === 'admin'
    ? '/admin/dashboard'
    : ['organisation', 'org_admin', 'staff', 'trainee'].includes(user?.role)
      ? '/org/dashboard'
      : user
        ? '/home'
        : '/';

  return (
    <PublicSiteLayout>
      <main className="public-page public-page--narrow">
        <section className="public-info-card" aria-labelledby="not-found-title">
          <p className="public-page__eyebrow">404</p>
          <h1 id="not-found-title">Page not found</h1>
          <p>The page may have moved or the link may be incomplete.</p>
          <div className="public-page__actions">
            <Link className="public-page__button" to={recoveryPath}>Return to SkillBridge</Link>
            <Link className="public-page__text-link" to="/catalogue">Browse courses</Link>
          </div>
        </section>
      </main>
    </PublicSiteLayout>
  );
};

export default NotFound;
