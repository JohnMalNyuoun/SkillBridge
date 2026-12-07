import { useState } from 'react';
import Navbar from '../../components/common/Navbar';
import { isLearningDemoMode, submitDemoAttendanceCode } from '../../mocks/learningPreviewAdapter';
import './learningWorkspace.css';

const LearnerAttendance = () => {
  const [sampleCode, setSampleCode] = useState('');
  const [notice, setNotice] = useState('');
  const demoMode = isLearningDemoMode();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await submitDemoAttendanceCode();
    setNotice(result.message);
    setSampleCode('');
  };

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Learner dashboard</p>
          <h1>Class attendance</h1>
          <p>Attendance history and physical class check-in are not connected to a backend service yet.</p>
        </header>
        <aside className="learning-preview-notice" role="note">
          No attendance is recorded by this page. QR scanning, attendance codes, schedules, and attendance history require a future server-side feature.
        </aside>
        <section className="learning-panel">
          <h2>Check-in interface preview</h2>
          <p className="learning-muted">
            Use sample text only. The preview will not submit or store the value.
          </p>
          <form className="learning-form" onSubmit={handleSubmit}>
            <label>
              Sample class code
              <input
                autoComplete="off"
                maxLength={40}
                placeholder="Example only"
                required
                value={sampleCode}
                onChange={(event) => setSampleCode(event.target.value)}
                disabled={!demoMode}
              />
            </label>
            <button className="learning-button" disabled={!demoMode} type="submit">
              Preview check-in (not recorded)
            </button>
          </form>
          {notice && <p className="learning-preview-notice" role="status">{notice}</p>}
        </section>
        <section className="learning-panel" style={{ marginTop: '16px' }}>
          <h2>Attendance history</h2>
          <p className="learning-empty">No attendance records are available from the current backend.</p>
        </section>
      </main>
    </div>
  );
};

export default LearnerAttendance;
