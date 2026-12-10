import './SocialMediaPlaceholders.css';

const platforms = [
  {
    name: 'Facebook',
    icon: (
      <path d="M14 21v-8h2.7l.4-3H14V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V10H8.2v3h2.7v8H14Z" />
    )
  },
  {
    name: 'Instagram',
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="18" cy="6.5" r="1.25" />
      </>
    )
  },
  {
    name: 'YouTube',
    icon: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m10 9 5 3-5 3V9Z" />
      </>
    )
  },
  {
    name: 'X',
    icon: (
      <path
        d="m5 4 14 16M19 4 5 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    )
  }
];

const SocialMediaPlaceholders = () => (
  <div className="social-placeholders" role="group" aria-label="Social media placeholders">
    <strong>Follow us</strong>
    <div className="social-placeholders__items">
      {platforms.map(({ name, icon }) => (
        <span className="social-placeholders__item" key={name}>
          <svg
            className="social-placeholders__icon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            {icon}
          </svg>
          {name}
        </span>
      ))}
    </div>
  </div>
);

export default SocialMediaPlaceholders;
