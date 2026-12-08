import Navbar from '../../components/common/Navbar';
import { AdminPageHeader } from '../../components/admin/AdminComponents';
import '../../components/admin/adminWorkspace.css';

const PlannedFeature = ({ title, description, backendStatus, availableData }) => (
  <div className="fh-page">
    <Navbar />
    <AdminPageHeader title={title} description={description} />
    <div className="fh-container">
      <div className="admin-planned-state">
        <div className="admin-planned-card">
          <span className="admin-backend-badge">Backend status: {backendStatus}</span>
          <h2 style={{ marginTop: '16px' }}>Feature unavailable</h2>
          <p>
            This administration view is intentionally not populated with mock or invented records.
          </p>
          {availableData && <p style={{ marginTop: '10px' }}>{availableData}</p>}
        </div>
        <aside className="admin-detail-panel">
          <h2>Available now</h2>
          <p>Use Organisations, Courses, Learners, Notifications, and Dashboard for connected administration data.</p>
        </aside>
      </div>
    </div>
  </div>
);

export default PlannedFeature;
