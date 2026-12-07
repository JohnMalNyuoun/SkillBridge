
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { youthGoogleLogin, youthLogin } from '../../services/authService';
import useAuth from '../../hooks/useAuth';
import { isNativeAndroid } from '../../services/nativeAuthSession';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';

const YouthLogin = () => {
  const navigate = useNavigate();
  const {
    login,
    user,
    loading: sessionLoading,
    sessionNotice,
    retrySessionRestore
  } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isNativeAndroid() || sessionLoading || !user) return;
    if (user.role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
    } else if (['org_admin', 'staff', 'trainee', 'organisation'].includes(user.role)) {
      navigate('/org/courses', { replace: true });
    } else {
      navigate('/home', { replace: true });
    }
  }, [navigate, sessionLoading, user]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const completeLogin = (user) => {
    if (user.role === 'admin') {
      navigate('/admin/dashboard');
    } else if (['org_admin', 'staff', 'trainee'].includes(user.role)) {
      navigate('/org/courses');
    } else {
      navigate('/home');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sessionLoading) return;
    setError('');
    setLoading(true);

    try {
      const res = await youthLogin(form);
      await login(res.data.user, res.data.token, res.data.refreshToken);
      completeLogin(res.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    const res = await youthGoogleLogin(idToken);
    await login(res.data.user, res.data.token, res.data.refreshToken);
    completeLogin(res.data.user);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(160deg, var(--bg-base) 0%, var(--fb-blue-subtle) 100%)',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'center',
      padding: '24px 16px',
      paddingBottom: '24px'
    }}>
      <div className="fh-auth-card" style={{
        width: '100%',
        maxWidth: '400px',
        padding: '32px 20px',
        marginTop: '24px'
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <h1 style={{
            fontSize: '2rem',
            fontWeight: 900,
            color: 'var(--fb-blue)',
            letterSpacing: '-0.5px'
          }}>
            SkillBridge
          </h1>
          <p style={{
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            marginTop: '4px'
          }}>
            Your next opportunity starts here
          </p>
        </div>

        <h2 style={{
          fontSize: '1.15rem',
          fontWeight: 800,
          color: 'var(--text-primary)',
          marginBottom: '24px'
        }}>
          Sign in to your account
        </h2>

        {error && (
          <div style={{
            background: 'var(--danger-bg)',
            borderLeft: '4px solid var(--danger-primary)',
            borderRadius: '8px',
            padding: '12px 16px',
            marginBottom: '16px',
            fontSize: '0.88rem',
            color: 'var(--danger-text)'
          }}>
            {error}
          </div>
        )}

        {sessionNotice && (
          <div
            role="status"
            style={{
              background: 'var(--bg-section-alt)',
              borderLeft: '4px solid var(--fb-blue)',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '16px',
              fontSize: '0.88rem',
              color: 'var(--text-secondary)'
            }}
          >
            {sessionNotice}{' '}
            <button type="button" onClick={retrySessionRestore} disabled={sessionLoading}>
              Try again
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <Input
            label="Email Address"
            type="email"
            name="email"
            placeholder="your@email.com"
            value={form.email}
            onChange={handleChange}
            required
          />
          <Input
            label="Password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={form.password}
            onChange={handleChange}
            required
          />

          <Button
            type="submit"
            fullWidth
            loading={loading || sessionLoading}
            style={{ marginTop: '8px' }}
          >
            Sign In
          </Button>
        </form>

        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          onError={setError}
          disabled={loading || sessionLoading}
        />

        <p style={{ textAlign: 'center', marginTop: '12px', fontSize: '0.88rem' }}>
          <Link to="/forgot-password" style={{ color: 'var(--fb-blue)', fontWeight: 700 }}>
            Forgot your password?
          </Link>
        </p>

        <p style={{
          textAlign: 'center',
          marginTop: '20px',
          fontSize: '0.88rem',
          color: 'var(--text-muted)'
        }}>
          Don't have an account?{' '}
          <Link to="/register" style={{
            color: 'var(--fb-blue)',
            fontWeight: 700
          }}>
            Register here
          </Link>
        </p>

        <p style={{
          textAlign: 'center',
          marginTop: '12px',
          fontSize: '0.88rem',
          color: 'var(--text-muted)'
        }}>
          Are you an organisation?{' '}
          <Link to="/org/login" style={{
            color: 'var(--fb-blue)',
            fontWeight: 700
          }}>
            Login here
          </Link>
        </p>
      </div>
    </div>
  );
};

export default YouthLogin;