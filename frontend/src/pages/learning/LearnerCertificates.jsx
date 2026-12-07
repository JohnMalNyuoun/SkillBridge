import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import './learningWorkspace.css';

const LearnerCertificates = () => (
  <div className="fh-page">
    <Navbar />
    <main className="learning-shell">
      <header className="instructor-heading">
        <p className="learning-eyebrow">Learner dashboard</p>
        <h1>Certificates</h1>
        <p>Certificates are not issued or stored by the current SkillBridge backend.</p>
      </header>
      <aside className="learning-preview-notice" role="note">
        No certificate has been generated. This page does not claim course completion or provide downloadable credentials.
      </aside>
      <section className="learning-panel">
        <h2>Issued certificates</h2>
        <p className="learning-empty">There are no certificate records available for this account.</p>
        <Link className="learning-button learning-button--secondary" to="/my-courses">Return to My Courses</Link>
      </section>
    </main>
  </div>
);

export default LearnerCertificates;
