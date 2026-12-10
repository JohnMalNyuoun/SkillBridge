import { Link } from 'react-router-dom';
import skillBridgeLogo from '../assets/skillbridge logo.jpg';
import SocialMediaPlaceholders from './SocialMediaPlaceholders';
import './PublicSiteLayout.css';

const PublicSiteLayout = ({ children }) => (
  <div className="public-site">
    <header className="public-site__header">
      <nav className="public-site__nav" aria-label="Public navigation">
        <Link className="public-site__brand" to="/" aria-label="SkillBridge home">
          <img src={skillBridgeLogo} alt="" />
          <span>SkillBridge</span>
        </Link>
        <div className="public-site__links">
          <Link to="/learning-formats">Learning formats</Link>
          <Link to="/about">About</Link>
          <Link to="/help">Help</Link>
          <Link to="/updates">Updates</Link>
          <Link className="public-site__sign-in" to="/login">Sign in</Link>
        </div>
      </nav>
    </header>
    {children}
    <footer className="public-site__footer">
      <div>
        <strong>SkillBridge</strong>
        <p>Connecting Kakuma youth with courses and opportunities.</p>
      </div>
      <div className="public-site__footer-links">
        <nav aria-label="Footer navigation">
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/help">Help / FAQ</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/updates">Updates</Link>
        </nav>
        <SocialMediaPlaceholders />
      </div>
    </footer>
  </div>
);

export default PublicSiteLayout;
