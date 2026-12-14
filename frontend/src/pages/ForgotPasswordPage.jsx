import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, ArrowLeft, CheckCircle2, Mail, ExternalLink } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ForgotPasswordPage() {
  const { setSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const urlToken = searchParams.get('token') || '';

  const [step, setStep] = useState(urlToken ? 2 : 1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(urlToken);
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      setStep(2);
    }
  }, [urlToken]);

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: trimmedEmail });
      setDeliveryInfo({
        mode: data.deliveryMode || 'dev-fallback',
        message: data.message,
        previewUrl: data.previewUrl || '',
        resetToken: data.resetToken || '',
      });
      if (data.resetToken) {
        setToken(data.resetToken);
      } else {
        setToken('');
      }
      showToast(data.message || 'Reset email sent!', 'success');
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!token.trim() || !password) {
      setError('Reset token and new password are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        token,
        password,
        confirmPassword,
      });
      setSession(data.token, data.user);
      showToast('Password updated! You are now signed in.', 'success');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="card animate-in" style={{ width: '100%', maxWidth: 450, padding: 30 }}>
        <Link
          to="/login"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--text-secondary)',
            fontSize: '0.86rem',
            marginBottom: 18,
          }}
        >
          <ArrowLeft size={16} /> Back to login
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div className="brand-logo" style={{ width: 42, height: 42 }}>
            <KeyRound size={20} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
              {step === 1 ? 'Forgot Password' : 'Reset Your Password'}
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {step === 1
                ? 'Enter your email and we will send a 6-digit reset code.'
                : 'Check your email for the 6-digit code and choose a new password.'}
            </p>
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.14)',
              color: 'var(--danger)',
              fontSize: '0.88rem',
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        {step === 1 ? (
          <form
            onSubmit={handleRequestReset}
            noValidate
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div>
              <label className="input-label" htmlFor="reset-email">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                className="input-field"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Mail size={16} />
              <span>{submitting ? 'Sending reset code...' : 'Send Reset Code to Email'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {deliveryInfo && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--accent-soft)',
                  fontSize: '0.82rem',
                  color: 'var(--text-primary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} />
                  <span>{deliveryInfo.message}</span>
                </div>
                {deliveryInfo.previewUrl && (
                  <a
                    href={deliveryInfo.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: 'var(--accent)',
                      fontWeight: 700,
                    }}
                  >
                    <ExternalLink size={14} /> Open sent email preview (Ethereal)
                  </a>
                )}
                {deliveryInfo.resetToken && (
                  <div style={{ wordBreak: 'break-all', color: 'var(--text-secondary)' }}>
                    Dev code pre-filled: <strong>{deliveryInfo.resetToken}</strong>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="input-label" htmlFor="reset-token">
                Email Reset Code
              </label>
              <input
                id="reset-token"
                type="text"
                className="input-field"
                placeholder="Enter the 6-digit code from your email"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <div>
              <label className="input-label" htmlFor="new-password">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                className="input-field"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="input-label" htmlFor="confirm-new-password">
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                className="input-field"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Updating password...' : 'Reset Password'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setError('');
                setStep(1);
              }}
            >
              Use a different email / Resend
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
