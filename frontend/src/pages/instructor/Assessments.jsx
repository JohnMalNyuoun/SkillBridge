import { useState } from 'react';
import Navbar from '../../components/common/Navbar';
import { isLearningDemoMode } from '../../mocks/learningPreviewAdapter';
import '../../pages/learning/learningWorkspace.css';

const InstructorAssessments = () => {
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [previews, setPreviews] = useState([]);
  const [notice, setNotice] = useState('');
  const demoMode = isLearningDemoMode();

  const addPreview = (event) => {
    event.preventDefault();
    setPreviews((current) => [{
      id: `${Date.now()}-${current.length}`,
      title: title.trim(),
      question: question.trim()
    }, ...current]);
    setTitle('');
    setQuestion('');
    setNotice('Preview added locally. It was not saved, assigned, or delivered.');
  };

  const removePreview = (id) => {
    setPreviews((current) => current.filter((item) => item.id !== id));
    setNotice('Local preview removed.');
  };

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <header className="instructor-heading">
          <p className="learning-eyebrow">Instructor workspace</p>
          <h1>Assessment authoring preview</h1>
          <p>Assessment storage, learner delivery, grading, and results are not connected in the current backend.</p>
        </header>
        <aside className="learning-preview-notice" role="note">
          Local preview only — drafts exist in this page until it is refreshed. Nothing is sent to or stored in SkillBridge.
        </aside>
        <div className="instructor-workspace">
          <section className="learning-panel">
            <h2>Create a layout preview</h2>
            <form className="learning-form" onSubmit={addPreview}>
              <label>
                Assessment title
                <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <label>
                Example question
                <textarea required maxLength={1000} rows={4} value={question} onChange={(event) => setQuestion(event.target.value)} />
              </label>
              <button className="learning-button" disabled={!demoMode} type="submit">Add local preview</button>
              {!demoMode && <p className="learning-muted">Preview editing is available in development builds only.</p>}
            </form>
            {notice && <p className="learning-preview-notice" role="status">{notice}</p>}
          </section>
          <section className="learning-panel">
            <h2>Local drafts</h2>
            {previews.length === 0 ? (
              <p className="learning-empty">No local assessment previews yet.</p>
            ) : previews.map((item) => (
              <article className="learning-preview-card" key={item.id} style={{ marginBottom: '12px' }}>
                <p className="learning-eyebrow">Not assigned</p>
                <h3>{item.title}</h3>
                <p>{item.question}</p>
                <button className="learning-text-button learning-text-button--danger" onClick={() => removePreview(item.id)} type="button">
                  Remove local preview
                </button>
              </article>
            ))}
          </section>
        </div>
      </main>
    </div>
  );
};

export default InstructorAssessments;
