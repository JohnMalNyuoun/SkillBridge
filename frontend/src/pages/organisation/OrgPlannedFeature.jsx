import Navbar from '../../components/common/Navbar';
import { OrgPageHeader } from '../../components/organisation/OrgComponents';
import '../../components/organisation/orgWorkspace.css';

const OrgPlannedFeature = ({ title, description, backendStatus, availableData }) => (
  <div className="fh-page">
    <Navbar />
    <OrgPageHeader eyebrow="Organisation workspace" title={title} description={description} />
    <main className="fh-container">
      <div className="org-planned-state">
        <section className="org-planned-card">
          <span className="org-backend-badge">Backend status: {backendStatus}</span>
          <h2 style={{ marginTop: '16px' }}>Feature unavailable</h2>
          <p>These records are not populated with invented data or mock learner activity.</p>
          {availableData && <p style={{ marginTop: '10px' }}>{availableData}</p>}
        </section>
        <aside className="org-detail-panel">
          <h2>Available now</h2>
          <p>Use Dashboard, Courses, Applications, Learners, Impact, Communications, Profile, and Settings.</p>
        </aside>
      </div>
    </main>
  </div>
);

export default OrgPlannedFeature;
