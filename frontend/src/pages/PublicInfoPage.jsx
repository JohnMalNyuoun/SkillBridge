import { useState } from 'react';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { previewContactRequest } from '../mocks/publicPreviewAdapter';
import './publicPages.css';

const pageContent = {
  '/about': {
    eyebrow: 'About SkillBridge',
    title: 'Connecting youth with learning opportunities',
    paragraphs: [
      'SkillBridge connects youth in Kakuma with courses and opportunities posted by organisations.',
      'The platform supports online, in-person and hybrid course formats while preserving the existing application and acceptance process.'
    ]
  },
  '/help': {
    eyebrow: 'Help and FAQ',
    title: 'Using SkillBridge',
    faqs: [
      ['How do I apply for a course?', 'Sign in with your youth account, browse available courses, open a listing and submit the application questions before the deadline.'],
      ['When can I open a classroom?', 'Classroom access is available to a learner with an accepted application for that course.'],
      ['Can I withdraw an accepted application?', 'The current application workflow does not allow an accepted application to be withdrawn.'],
      ['Are attendance and certificates live?', 'Those learning features do not yet have connected backend services in this application. The preview pages are clearly marked.']
    ]
  },
  '/privacy': {
    eyebrow: 'Privacy information',
    title: 'Privacy policy publication pending',
    paragraphs: [
      'An approved privacy policy has not been published in this frontend. This notice is not a privacy policy and should not be treated as legal advice.',
      'Do not submit sensitive information through preview-only forms. Existing account and application flows continue to use the current SkillBridge services.'
    ]
  },
  '/terms': {
    eyebrow: 'Terms of use',
    title: 'Terms publication pending',
    paragraphs: [
      'Approved terms of use have not been published in this frontend. This placeholder is not a contract or legal notice.',
      'Course participation and application decisions continue to follow the current organisation and application workflows.'
    ]
  }
};

const ContactPreview = () => {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const previewSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await previewContactRequest();
      setNotice(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="public-info-card">
      <h2>Contact SkillBridge</h2>
      <p className="preview-notice">
        Contact delivery is not connected yet. This preview will not send or store a message.
      </p>
      <form className="public-contact-form" onSubmit={previewSubmit}>
        <label>
          Your name
          <input autoComplete="name" required maxLength={120} />
        </label>
        <label>
          Email address
          <input autoComplete="email" required type="email" maxLength={254} />
        </label>
        <label>
          Message
          <textarea required rows={5} maxLength={2000} />
        </label>
        <button className="public-page__button" disabled={busy} type="submit">
          {busy ? 'Preparing preview…' : 'Preview contact request (not sent)'}
        </button>
        {notice && <p role="status">{notice}</p>}
      </form>
    </section>
  );
};

const PublicInfoPage = ({ page = 'about' }) => {
  if (page === 'contact') {
    return (
      <PublicSiteLayout>
        <main className="public-page public-page--narrow">
          <header className="public-page__heading">
            <p className="public-page__eyebrow">Contact</p>
            <h1>Get in touch</h1>
            <p>Contact details and message delivery are not configured in this public frontend yet.</p>
          </header>
          <ContactPreview />
        </main>
      </PublicSiteLayout>
    );
  }

  const content = pageContent[`/${page}`] || pageContent['/about'];
  return (
    <PublicSiteLayout>
      <main className="public-page public-page--narrow">
        <header className="public-page__heading">
          <p className="public-page__eyebrow">{content.eyebrow}</p>
          <h1>{content.title}</h1>
        </header>
        {content.paragraphs && (
          <section className="public-info-card">
            {content.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        )}
        {content.faqs && (
          <section className="public-faq-list" aria-label="Frequently asked questions">
            {content.faqs.map(([question, answer]) => (
              <details className="public-info-card" key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>
        )}
      </main>
    </PublicSiteLayout>
  );
};

export default PublicInfoPage;
