import { Link } from 'react-router-dom';
import SocialMediaPlaceholders from '../components/SocialMediaPlaceholders';
import skillBridgeLogo from '../assets/skillbridge logo.jpg';
import './Landing.css';

const destinations = [
  {
    category: 'LEARN',
    title: 'Find a course that moves you forward',
    description: 'Explore course listings and learning pathways shared by participating organisations.',
    image: '/pexels-gustavo-fring-4173338.jpg',
    alt: 'Learner following an online lesson on a computer',
    link: '/catalogue',
    linkLabel: 'Explore courses'
  },
  {
    category: 'DISCOVER',
    title: 'See what is happening on SkillBridge',
    description: 'Catch up on platform news, new features, and community updates.',
    image: '/pexels-pavel-danilyuk-8423011.jpg',
    alt: 'A teacher leading a lesson in a classroom',
    link: '/updates',
    linkLabel: 'Read the latest'
  },
  {
    category: 'PARTNER',
    title: 'Bring your organisation closer to talent',
    description: 'Share learning programmes and opportunities with youth through one workspace.',
    image: '/pexels-mikhail-nilov-6739931.jpg',
    alt: 'An educator standing in a classroom',
    link: '/org/register',
    linkLabel: 'Join as an organisation'
  }
];

const Landing = () => (
  <div className="landing">
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <Link className="landing-brand" to="/" aria-label="SkillBridge home">
          <img src={skillBridgeLogo} alt="" />
          <span>SkillBridge</span>
        </Link>

        <div className="landing-nav__links">
          <Link to="/learning-formats">Learning formats</Link>
          <Link className="landing-nav__optional" to="/updates">Updates</Link>
          <Link className="landing-nav__optional" to="/about">About</Link>
          <Link className="landing-nav__optional" to="/help">Help</Link>
          <Link className="landing-nav__signin" to="/login">Sign in</Link>
          <Link className="landing-nav__join" to="/register">Join SkillBridge</Link>
        </div>
      </nav>
    </header>

    <main>
      <section className="landing-hero">
        <div className="landing-hero__copy">
          <p className="landing-eyebrow">
            <span aria-hidden="true" />
            A bridge to what comes next
          </p>
          <h1>
            Your next step
            <br />
            <span>starts here.</span>
          </h1>
          <p className="landing-hero__intro">
            Discover learning opportunities, develop practical skills, and connect
            with organisations through one platform built to support youth in
            Kakuma and beyond.
          </p>
          <div className="landing-hero__actions">
            <Link className="landing-button landing-button--primary" to="/catalogue">
              Explore opportunities
            </Link>
            <Link className="landing-button landing-button--quiet" to="/about">
              Get to know us
            </Link>
          </div>
          <div className="landing-hero__note">
            Built for youth in Kakuma and host communities
          </div>
        </div>

        <div className="landing-hero__visual">
          <div className="landing-hero__image-caption">
            <span className="landing-hero__caption-mark" aria-hidden="true">
              01
            </span>
            <span>
              <strong>Make room for your next chapter</strong>
              <small>Learning starts with a first step.</small>
            </span>
          </div>
          <div className="landing-hero__orbit landing-hero__orbit--top" aria-hidden="true" />
          <div className="landing-hero__orbit landing-hero__orbit--bottom" aria-hidden="true" />
        </div>
      </section>

      <section className="landing-discover" aria-labelledby="discover-heading">
        <div className="landing-section-heading">
          <div>
            <p className="landing-eyebrow">Explore SkillBridge</p>
            <h2 id="discover-heading">A platform with room to grow</h2>
          </div>
          <p>
            Start with what you need today. Find learning, follow what is new,
            or connect your organisation with the community.
          </p>
        </div>

        <div className="landing-destinations">
          {destinations.map((destination, index) => (
            <article className="landing-destination" key={destination.title}>
              <Link
                className="landing-destination__image-link"
                to={destination.link}
                aria-label={destination.linkLabel}
              >
                <img
                  src={destination.image}
                  alt={destination.alt}
                  loading="lazy"
                />
                <span className="landing-destination__number">
                  0{index + 1}
                </span>
              </Link>
              <div className="landing-destination__body">
                <p className="landing-eyebrow">{destination.category}</p>
                <h3>{destination.title}</h3>
                <p>{destination.description}</p>
                <Link className="landing-text-link" to={destination.link}>
                  {destination.linkLabel}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-path" aria-labelledby="path-heading">
        <div className="landing-path__photo">
          <img
            src="/sk%201%20trained.jpg"
            alt="A learner studying online with a laptop"
            loading="lazy"
          />
          <div className="landing-path__photo-label">
            A place to begin
          </div>
        </div>
        <div className="landing-path__content">
          <p className="landing-eyebrow">Your journey, your pace</p>
          <h2 id="path-heading">From finding an opportunity to following your progress.</h2>
          <p>
            SkillBridge brings course listings and opportunities shared by
            participating organisations into one place. Create an account to
            apply and keep track of your application updates.
          </p>
          <ol className="landing-steps">
            <li>
              <span>01</span>
              <div><strong>Explore</strong><small>Browse courses and opportunities.</small></div>
            </li>
            <li>
              <span>02</span>
              <div><strong>Apply</strong><small>Send your application through the platform.</small></div>
            </li>
            <li>
              <span>03</span>
              <div><strong>Keep moving</strong><small>Follow your application status in your account.</small></div>
            </li>
          </ol>
          <Link className="landing-text-link" to="/catalogue">
            Browse the course catalogue
          </Link>
        </div>
      </section>

      <section className="landing-audience" aria-labelledby="audience-heading">
        <div className="landing-audience__intro">
          <p className="landing-eyebrow">Made for shared progress</p>
          <h2 id="audience-heading">Different journeys. One place to connect.</h2>
          <p>
            SkillBridge helps young people discover what is available and gives
            organisations a place to share programmes and manage applications.
          </p>
        </div>
        <div className="landing-audience__cards">
          <article className="landing-audience-card">
            <span className="landing-audience-card__mark" aria-hidden="true">Y</span>
            <p className="landing-eyebrow">For youth</p>
            <h3>Make your next move</h3>
            <p>Find learning opportunities, apply, and follow your progress from your account.</p>
            <Link className="landing-text-link" to="/register">
              Create a youth account
            </Link>
          </article>
          <article className="landing-audience-card landing-audience-card--partner">
            <span className="landing-audience-card__mark" aria-hidden="true">P</span>
            <p className="landing-eyebrow">For organisations</p>
            <h3>Share what you offer</h3>
            <p>Publish course listings, connect with applicants, and manage your programmes.</p>
            <Link className="landing-text-link" to="/org/register">
              Register your organisation
            </Link>
          </article>
        </div>
      </section>

      <section className="landing-cta">
        <div>
          <p className="landing-eyebrow">Your future is not one-size-fits-all</p>
          <h2>Find the opportunity that feels right for you.</h2>
        </div>
        <Link className="landing-button landing-button--light" to="/catalogue">
          Start exploring
        </Link>
      </section>
    </main>

    <footer className="landing-footer">
      <div className="landing-footer__main">
        <div className="landing-footer__brand">
          <Link className="landing-brand" to="/" aria-label="SkillBridge home">
            <img src={skillBridgeLogo} alt="" />
            <span>SkillBridge</span>
          </Link>
          <p>Connecting youth with learning and opportunity.</p>
          <SocialMediaPlaceholders />
        </div>
        <div className="landing-footer__links" aria-label="Footer navigation">
          {[
            { label: 'Courses', link: '/catalogue' },
            { label: 'Updates', link: '/updates' },
            { label: 'About', link: '/about' },
            { label: 'Help', link: '/help' },
            { label: 'Contact', link: '/contact' },
            { label: 'For organisations', link: '/org/register' }
          ].map((item) => (
            <Link key={item.link} to={item.link}>{item.label}</Link>
          ))}
        </div>
      </div>
      <div className="landing-footer__bottom">
        <span>&copy; {new Date().getFullYear()} SkillBridge</span>
        <div>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/login">Sign in</Link>
        </div>
      </div>
    </footer>
  </div>
);

export default Landing;
