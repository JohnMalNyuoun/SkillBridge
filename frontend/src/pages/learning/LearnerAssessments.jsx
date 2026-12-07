import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import './learningWorkspace.css';

const LearnerAssessments = () => (
  <div className="fh-page">
    <Navbar />
    <main className="learning-shell">
      <header className="instructor-heading">
        <p className="learning-eyebrow">Learner dashboard</p>
        <h1>Assessments</h1>
        <p>Assessment delivery, submissions, and results are not connected to the current backend.</p>
      </header>
      <aside className="learning-preview-notice" role="note">
        Assessment previews created by instructors are local interface samples only. They are not delivered to learners and do not have stored results.
      </aside>
      <section className="learning-panel">
        <h2>Available assessments</h2>
        <p className="learning-empty">No live assessments are available in this account.</p>
        <Link className="learning-button learning-button--secondary" to="/my-courses">Return to My Courses</Link>
      </section>
    </main>
  </div>
);

export default LearnerAssessments;
