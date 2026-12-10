import PublicSiteLayout from '../components/PublicSiteLayout';
import './publicPages.css';

const pageContent = {
  '/learning-formats': {
    eyebrow: 'Learning formats',
    title: 'Choose a format that fits your world.',
    intro:
      'SkillBridge is designed to support free learning through online study, physical classrooms and hybrid programs.',
    sectionEyebrow: 'Formats',
    sectionTitle: 'One platform, different ways to learn',
    sectionDescription:
      'Course owners define the format and schedule for each approved learning opportunity.',
    formats: [
      {
        title: 'Learn online',
        description:
          'Study through lessons, videos and digital learning resources on an internet-connected device.'
      },
      {
        title: 'Attend a classroom',
        description:
          'Join physical sessions, follow a schedule and participate in instructor-led activities.'
      },
      {
        title: 'Join a hybrid program',
        description:
          'Combine flexible online lessons with scheduled in-person or live learning sessions.'
      }
    ]
  },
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
      ['Are attendance and certificates live?', 'Accepted learners can view attendance for course sessions and certificates issued to their account. Assessment delivery is not yet connected.']
    ]
  },
  '/privacy': {
    eyebrow: 'Privacy information',
    title: 'Privacy policy publication pending',
    paragraphs: [
      'An approved privacy policy has not been published in this frontend. This notice is not a privacy policy and should not be treated as legal advice.',
      'Existing account and application flows continue to use the current SkillBridge services. The public contact form does not send or store messages.'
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

const ContactUnavailable = () => {
  return (
    <section className="public-info-card">
      <h2>Contact SkillBridge</h2>
      <p role="note">
        Direct contact delivery is not configured yet. This page does not send or store messages.
      </p>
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
          <ContactUnavailable />
        </main>
      </PublicSiteLayout>
    );
  }

  const content = pageContent[`/${page}`] || pageContent['/about'];
  return (
    <PublicSiteLayout>
      <main
        className={`public-page public-page--narrow${page === 'learning-formats' ? ' public-page--learning-formats' : ''}`}
      >
        <header className="public-page__heading">
          <p className="public-page__eyebrow">{content.eyebrow}</p>
          <h1>{content.title}</h1>
          {content.intro && <p>{content.intro}</p>}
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
        {content.formats && (
          <section className="public-format-section" aria-labelledby="learning-format-heading">
            <header className="public-format-section__heading">
              <p className="public-page__eyebrow">{content.sectionEyebrow}</p>
              <h2 id="learning-format-heading">{content.sectionTitle}</h2>
              <p>{content.sectionDescription}</p>
            </header>
            <div className="public-format-grid">
              {content.formats.map((format) => (
                <article className="public-info-card public-format-card" key={format.title}>
                  <h3>{format.title}</h3>
                  <p>{format.description}</p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </PublicSiteLayout>
  );
};

export default PublicInfoPage;
