import { useEffect, useState } from 'react';
import './SkillBridgeLoader.css';

const SkillBridgeLoader = ({
  message = 'Preparing your learning space...',
  size = 'medium'
}) => {
  const [showCharacter, setShowCharacter] = useState(false);

  useEffect(() => {
    const timerId = window.setTimeout(() => setShowCharacter(true), 180);
    return () => window.clearTimeout(timerId);
  }, []);

  return (
    <div className="skillbridge-loader" role="status" aria-live="polite">
      {showCharacter && (
        <svg
          className={`skillbridge-loader__character skillbridge-loader__character--${size}`}
          viewBox="0 0 120 100"
          aria-hidden="true"
        >
          <ellipse className="skillbridge-loader__shadow" cx="60" cy="91" rx="22" ry="4" />
          <g className="skillbridge-loader__walker">
            <path className="skillbridge-loader__leg skillbridge-loader__leg--back" d="M53 72v12l-6 5" />
            <path className="skillbridge-loader__leg skillbridge-loader__leg--front" d="M67 72v12l7 5" />
            <g className="skillbridge-loader__body">
              <path className="skillbridge-loader__arm" d="M46 51l-8 12 7 5" />
              <path className="skillbridge-loader__shirt" d="M48 43q12-7 24 0l5 31H43z" />
              <path className="skillbridge-loader__arm skillbridge-loader__arm--book" d="M74 49l7 8-7 7" />
              <rect className="skillbridge-loader__book" x="68" y="51" width="17" height="21" rx="2" />
              <path className="skillbridge-loader__book-line" d="M72 57h9M72 62h9M72 67h6" />
              <path className="skillbridge-loader__neck" d="M55 39h10v9H55z" />
              <circle className="skillbridge-loader__face" cx="60" cy="28" r="17" />
              <path className="skillbridge-loader__hair" d="M43 28q0-19 18-19 17 0 17 17-6-2-9-9-9 9-26 8z" />
              <circle className="skillbridge-loader__eye" cx="54" cy="29" r="1.5" />
              <circle className="skillbridge-loader__eye" cx="66" cy="29" r="1.5" />
              <path className="skillbridge-loader__smile" d="M55 35q5 5 10 0" />
            </g>
          </g>
        </svg>
      )}
      {message && <p className="skillbridge-loader__message">{message}</p>}
    </div>
  );
};

export default SkillBridgeLoader;
