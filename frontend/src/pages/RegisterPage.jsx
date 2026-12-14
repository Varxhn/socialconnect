import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Eye, EyeOff, Sun, Moon, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const fullName = form.fullName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();

    if (!fullName || !username || !email || !form.password) {
      setError('Please complete all required fields.');
      return;
    }
    if (fullName.length < 2 || fullName.length > 60) {
      setError('Full name must be between 2 and 60 characters.');
      return;
    }
    if (!/^[a-z0-9._]{3,30}$/.test(username)) {
      setError(
        'Username must be 3-30 characters and contain only letters, numbers, dots, or underscores.'
      );
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        ...form,
        fullName,
        username,
        email,
      });
      showToast(`Welcome to SocialConnect, ${user.fullName}!`, 'success');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={toggleTheme}
        style={{ position: 'fixed', top: 18, right: 18 }}
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
      </button>

      <div className="card animate-in" style={{ width: '100%', maxWidth: 460, padding: 30 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div className="brand-logo" style={{ width: 50, height: 50, margin: '0 auto 12px' }}>
            <Sparkles size={24} />
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '1.55rem',
              fontWeight: 800,
            }}
          >
            Join SocialConnect
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Create your profile and start sharing with your community.
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--danger)',
              fontSize: '0.88rem',
              marginBottom: 16,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div>
            <label className="input-label" htmlFor="reg-fullname">
              Full Name
            </label>
            <input
              id="reg-fullname"
              name="fullName"
              type="text"
              className="input-field"
              placeholder="Alex Rivera"
              value={form.fullName}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="input-label" htmlFor="reg-username">
              Username
            </label>
            <input
              id="reg-username"
              name="username"
              type="text"
              className="input-field"
              placeholder="alex.rivera"
              value={form.username}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="input-label" htmlFor="reg-email">
              Email Address
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              className="input-field"
              placeholder="alex@example.com"
              value={form.email}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="input-label" htmlFor="reg-password">
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="input-field"
                style={{ paddingRight: 42 }}
                placeholder="At least 6 characters"
                value={form.password}
                onChange={handleChange}
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                style={{
                  position: 'absolute',
                  right: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  padding: 6,
                }}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div>
            <label className="input-label" htmlFor="reg-confirm">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              className="input-field"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={handleChange}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: 6 }}>
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <p
          style={{
            margin: '18px 0 0',
            textAlign: 'center',
            fontSize: '0.9rem',
            color: 'var(--text-secondary)',
          }}
        >
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 700 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
