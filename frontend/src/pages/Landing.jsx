import { Link } from 'react-router-dom';
import skillBridgeLogo from '../assets/skillbridge logo.jpg';

const Landing = () => {
  return (
    <div style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>

      {/* Responsive Navigation Bar */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'var(--nav-bg)',
        borderBottom: '1px solid var(--border-color)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)'
      }}>
        <nav
          aria-label="Main navigation"
          style={{
            maxWidth: '1140px',
            margin: '0 auto',
            padding: '0 clamp(16px, 3vw, 24px)',
            height: '64px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          {/* Brand */}
          <Link
            to="/"
            aria-label="SkillBridge home"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              textDecoration: 'none',
              flexShrink: 0
            }}
          >
            <img
              src={skillBridgeLogo}
              alt=""
              style={{
                width: '40px',
                height: '30px',
                objectFit: 'contain',
                background: '#ffffff',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                padding: '2px'
              }}
            />
            <span
              style={{
                fontSize: 'clamp(1.15rem, 3.5vw, 1.35rem)',
                fontWeight: 900,
                color: 'var(--text-primary)',
                letterSpacing: '-0.5px'
              }}
            >
              SkillBridge
            </span>
          </Link>

          {/* Navigation Links */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'clamp(8px, 2vw, 14px)'
          }}>
            <Link
              to="/updates"
              style={{
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                textDecoration: 'none',
                padding: '8px 12px',
                borderRadius: '8px',
                transition: 'all 0.15s ease',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              Updates
            </Link>
            <Link
              to="/login"
              style={{
                fontSize: '0.9rem',
                fontWeight: 700,
                background: 'var(--fb-blue-subtle)',
                textDecoration: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                transition: 'all 0.15s ease',
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: '38px'
              }}
            >
              Sign In
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero Section */}
      <section style={{
        background: 'linear-gradient(165deg, var(--bg-base) 0%, var(--fb-blue-subtle) 100%)',
        padding: 'clamp(44px, 7vw, 76px) 20px clamp(52px, 8vw, 84px)',
        textAlign: 'center',
        position: 'relative'
      }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          

          <h1 style={{
            fontSize: 'clamp(1.9rem, 6vw, 3.1rem)',
            fontWeight: 800,
            color: 'var(--text-primary)',
            lineHeight: '1.18',
            marginBottom: '18px',
            letterSpacing: '-0.7px'
          }}>
            Your Next Opportunity
            <br />
            <span style={{ color: 'var(--fb-blue)' }}>
              Starts Here
            </span>
          </h1>

          <p style={{
            fontSize: 'clamp(0.98rem, 2.2vw, 1.1rem)',
            color: 'var(--text-secondary)',
            lineHeight: '1.7',
            marginBottom: '32px',
            maxWidth: '520px',
            margin: '0 auto 32px'
          }}>
            SkillBridge connects youth in Kakuma Refugee Camp with courses,
            mentorship, and opportunities posted by NGOs and CBOs 
            all in one place.
          </p>

          {/* Hero Action Buttons */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            maxWidth: '460px',
            margin: '0 auto'
          }}>
            {/* Primary Action Button: Get Started */}
            <Link
              to="/register"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                minHeight: '48px',
                padding: '12px 28px',
                borderRadius: '12px',
                background: 'var(--fb-blue)',
                color: 'var(--text-on-primary)',
                fontSize: '1rem',
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 4px 14px rgba(24, 119, 242, 0.35)',
                transition: 'all 0.2s ease',
                flex: '1 1 180px',
                textAlign: 'center',
                boxSizing: 'border-box'
              }}
            >
              Get Started
            </Link>
            <Link
              to="/catalogue"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '48px',
                padding: '12px 24px',
                borderRadius: '12px',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                fontSize: '1rem',
                fontWeight: 700,
                textDecoration: 'none',
                flex: '1 1 180px',
                textAlign: 'center',
                boxSizing: 'border-box'
              }}
            >
              Browse course examples
            </Link>
          </div>
        </div>
      </section>

      {/* The Problem */}
      <section style={{
        background: 'var(--bg-section-alt)',
        padding: '72px 24px',
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <h2 style={{
            fontSize: '1.6rem',
            fontWeight: '800',
            color: 'var(--text-primary)',
            marginBottom: '16px'
          }}>
            A clearer path to opportunities
          </h2>
          <p style={{
            fontSize: '1rem',
            color: 'var(--text-secondary)',
            lineHeight: '1.8'
          }}>
            SkillBridge brings course and opportunity listings shared by
            participating organisations into one place. Youth can review the
            details, submit applications, and follow their application status
            through their existing account.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section style={{
        background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--fb-blue-subtle) 100%)',
        padding: '72px 24px'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <h2 style={{
            fontSize: '1.6rem',
            fontWeight: '800',
            color: 'var(--text-primary)',
            textAlign: 'center',
            marginBottom: '56px'
          }}>
            How It Works
          </h2>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '32px'
          }}>
            {[
              {
                number: '1',
                title: 'Create Your Account',
                desc: 'Create a youth or organisation account to access the relevant workspace'
              },
              {
                number: '2',
                title: 'Explore Opportunities',
                desc: 'Explore courses and opportunities shared by participating organisations'
              },
              {
                number: '3',
                title: 'Apply Directly',
                desc: 'Submit your application inside SkillBridge — no WhatsApp needed'
              },
              {
                number: '4',
                title: 'Track Everything',
                desc: 'Get notified when you are shortlisted, accepted or rejected'
              }
            ].map((step, i) => (
              <div key={i} style={{ textAlign: 'center' }}>
                <div style={{
                  fontSize: '2.5rem',
                  fontWeight: '800',
                  color: 'var(--fb-blue)',
                  opacity: 0.6,
                  marginBottom: '12px'
                }}>
                  {step.number}
                </div>
                <h3 style={{
                  fontSize: '1rem',
                  fontWeight: '700',
                  color: 'var(--text-primary)',
                  marginBottom: '8px'
                }}>
                  {step.title}
                </h3>
                <p style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  lineHeight: '1.6'
                }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For Youth / For Orgs */}
      <section style={{ padding: '72px 24px', background: 'var(--bg-base)' }}>
        <div style={{
          maxWidth: '1040px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          alignItems: 'start',
          gap: '24px'
        }}>
          {/* Youth */}
          <div>
            <h2 style={{
              fontSize: '1.8rem',
              fontWeight: '800',
              color: 'var(--text-primary)',
              marginBottom: '20px',
              borderBottom: '3px solid var(--fb-blue)',
              paddingBottom: '12px',
              display: 'inline-block'
            }}>
              For Youth
            </h2>
            <p style={{
              fontSize: '0.95rem',
              color: 'var(--text-secondary)',
              lineHeight: '1.8',
              marginBottom: '28px',
              marginTop: '16px'
            }}>
              Whether you're a refugee or host community youth, explore courses
              and opportunities shared through SkillBridge. Apply, track your
              application status, and receive platform notifications.
            </p>
            <ul style={{
              listStyle: 'none',
              padding: 0,
              marginBottom: '28px'
            }}>
              {[
                'Explore available course listings',
                'Apply directly from the platform',
                'Track your application status',
                'Get notified when shortlisted'
              ].map((item, i) => (
                <li key={i} style={{
                  fontSize: '0.9rem',
                  color: 'var(--text-secondary)',
                  padding: '10px 0',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start'
                }}>
                  <span style={{ color: 'var(--fb-blue)', fontWeight: '700', marginTop: '2px' }}>{i + 1}</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link to="/register" style={{
              display: 'inline-block',
              background: 'var(--fb-blue)',
              color: 'var(--text-on-primary)',
              padding: '12px 28px',
              borderRadius: 'var(--radius)',
              fontSize: '0.95rem',
              fontWeight: '700',
              textDecoration: 'none'
            }}>
              Register as Youth
            </Link>
          </div>

          {/* Organisations */}
          <div>
            <h2 style={{
              fontSize: '1.8rem',
              fontWeight: '800',
              color: 'var(--text-primary)',
              marginBottom: '20px',
              borderBottom: '3px solid var(--fb-blue)',
              paddingBottom: '12px',
              display: 'inline-block'
            }}>
              For Organisations
            </h2>
            <p style={{
              fontSize: '0.95rem',
              color: 'var(--text-secondary)',
              lineHeight: '1.8',
              marginBottom: '28px',
              marginTop: '16px'
            }}>
              Organisations can publish course listings, review applications,
              manage course curriculum, and coordinate their work from one workspace.
            </p>
            <ul style={{
              listStyle: 'none',
              padding: 0,
              marginBottom: '28px'
            }}>
              {[
                'Post courses in minutes',
                'Share opportunities with youth on the platform',
                'Manage applications in one place',
                'Review application status'
              ].map((item, i) => (
                <li key={i} style={{
                  fontSize: '0.9rem',
                  color: 'var(--text-secondary)',
                  padding: '10px 0',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start'
                }}>
                  <span style={{
                    color: 'var(--fb-blue)',
                    fontWeight: '700',
                    marginTop: '2px'
                  }}>{i + 1}</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link to="/org/register" style={{
              display: 'inline-block',
              background: 'var(--fb-blue)',
              color: 'var(--text-on-primary)',
              padding: '12px 28px',
              borderRadius: 'var(--radius)',
              fontSize: '0.95rem',
              fontWeight: '700',
              textDecoration: 'none'
            }}>
              Register Your Organisation
            </Link>
          </div>
        </div>
      </section>

      {/* Learning capabilities and current availability */}
      <section style={{
        background: 'var(--bg-section-alt)',
        padding: 'clamp(48px, 7vw, 80px) 24px'
      }}>
        <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
          <div style={{ maxWidth: '700px', margin: '0 auto 34px', textAlign: 'center' }}>
            <p style={{
              color: 'var(--fb-blue)',
              fontSize: '0.78rem',
              fontWeight: 850,
              letterSpacing: '0.09em',
              marginBottom: '10px',
              textTransform: 'uppercase'
            }}>
              Learning on SkillBridge
            </p>
            <h2 style={{
              color: 'var(--text-primary)',
              fontSize: 'clamp(1.55rem, 4vw, 2.2rem)',
              fontWeight: 850,
              lineHeight: 1.25,
              marginBottom: '14px'
            }}>
              Course content and opportunities, in one place
            </h2>
            <p style={{
              color: 'var(--text-secondary)',
              fontSize: '0.98rem',
              lineHeight: 1.7,
              margin: 0
            }}>
              Organisations can manage course listings and embedded curriculum. Learners with an accepted application can open the classroom and view its available lessons and resources.
            </p>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))',
            gap: '16px'
          }}>
            {[
              {
                title: 'Online course materials',
                description: 'Curriculum sections can include lesson descriptions, secure video links, and supporting learning resources.'
              },
              {
                title: 'Organisation workspace',
                description: 'Authorised organisation managers can maintain course curriculum and review applications through existing tools.'
              },
              {
                title: 'Physical and hybrid delivery',
                description: 'Class scheduling, attendance tracking, and hybrid-session coordination are not available in the current platform yet.'
              }
            ].map((feature) => (
              <article key={feature.title} style={{
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
                padding: '22px'
              }}>
                <h3 style={{
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                  fontWeight: 800,
                  margin: '0 0 9px'
                }}>
                  {feature.title}
                </h3>
                <p style={{
                  color: 'var(--text-secondary)',
                  fontSize: '0.88rem',
                  lineHeight: 1.65,
                  margin: 0
                }}>
                  {feature.description}
                </p>
              </article>
            ))}
          </div>

          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <Link to="/catalogue" style={{
              display: 'inline-flex',
              minHeight: '44px',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-card)',
              color: 'var(--fb-blue-dark)',
              fontSize: '0.9rem',
              fontWeight: 800,
              padding: '10px 18px',
              textDecoration: 'none'
            }}>
              View course examples
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section style={{
        background: 'linear-gradient(135deg, var(--fb-blue-subtle), var(--bg-section-alt))',
        padding: '72px 24px',
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '540px', margin: '0 auto' }}>
          <h2 style={{
            fontSize: '1.8rem',
            fontWeight: '800',
            color: 'var(--text-primary)',
            marginBottom: '16px'
          }}>
            Ready to find your next opportunity?
          </h2>
          <p style={{
            fontSize: '1rem',
            color: 'var(--text-secondary)',
            marginBottom: '32px'
          }}>
            Create an account to explore the opportunities and learning tools available on SkillBridge.
          </p>
          <Link to="/register" style={{
            background: 'var(--fb-blue)',
            color: 'var(--text-on-primary)',
            padding: '14px 40px',
            borderRadius: 'var(--radius)',
            fontSize: '1rem',
            fontWeight: '800',
            textDecoration: 'none',
            display: 'inline-block'
          }}>
            Get Started
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        background: 'var(--footer-bg)',
        padding: '40px 24px',
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <p style={{
            fontSize: '1.2rem',
            fontWeight: '800',
            color: 'var(--fb-blue)',
            marginBottom: '8px'
          }}>
            SkillBridge
          </p>
          <p style={{
            fontSize: '0.85rem',
            color: 'var(--footer-text)',
            marginBottom: '24px'
          }}>
            Connecting Kakuma youth to the opportunities they deserve.
          </p>

          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '24px',
            flexWrap: 'wrap',
            marginBottom: '24px'
          }}>
            {[
              { label: 'Course Catalogue', link: '/catalogue' },
              { label: 'About', link: '/about' },
              { label: 'Help / FAQ', link: '/help' },
              { label: 'Contact', link: '/contact' },
              { label: 'Privacy', link: '/privacy' },
              { label: 'Terms', link: '/terms' },
              { label: 'For Youth', link: '/register' },
              { label: 'For Organisations', link: '/org/register' },
              { label: 'Sign In', link: '/login' }
            ].map((item, i) => (
              <Link key={i} to={item.link} style={{
                fontSize: '0.85rem',
                color: 'var(--footer-text)',
                textDecoration: 'none',
                opacity: 0.7
              }}>
                {item.label}
              </Link>
            ))}
          </div>

          <p style={{
            fontSize: '0.78rem',
            color: 'var(--footer-text)',
            opacity: 0.5
          }}>
            © 2026 SkillBridge. Built for the youth of Kakuma.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
