import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import AuthBackground3D from '../../components/auth/AuthBackground3D';
import AuthBrandShowcase from '../../components/auth/AuthBrandShowcase';
import BrandLogo from '../../components/common/BrandLogo';
import DemoNotice from '../../components/common/DemoNotice';
import { DEMO_MODE } from '../../demo/demoMode';
import './Auth.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, enterDemo } = useAuth();
  const { notify } = useFinance();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please provide both email address and password.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      notify('Signed in successfully! Welcome to FinPilot.', 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleExploreDemo = () => {
    enterDemo();
    notify('You are exploring FinPilot with synthetic demo data.', 'success');
    navigate('/');
  };

  return (
    <div className="auth-stage">
      <AuthBackground3D />
      <div className="auth-shell">
        <div className="auth-panel-left">
          <div className="auth-form-inner">
            <div className="auth-brand-header">
              <div className="auth-logo-badge">
                <BrandLogo size={38} variant="bare" />
              </div>
              <span className="auth-brand-kicker">FinPilot</span>
              <h1>Welcome to FinPilot</h1>
              <p>Take control of your money and build a smarter financial future.</p>
            </div>

            {error && (
              <div className="auth-error-banner" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {DEMO_MODE ? (
              <div className="space-y-4">
                <DemoNotice className="border-indigo-400/30 bg-indigo-950/50 text-slate-200" />
                <button
                  type="button"
                  onClick={handleExploreDemo}
                  className="auth-primary-btn"
                >
                  <span>Explore Demo</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <p className="auth-switch-text">
                  No account or credentials needed. Try the sample dashboard and tools.
                </p>
              </div>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="auth-form-stack">
                  <div className="auth-field">
                    <label htmlFor="login-email">Email address</label>
                    <div className="auth-input-wrap">
                      <Mail className="auth-input-icon" aria-hidden="true" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        autoFocus
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="auth-input"
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="login-password">Password</label>
                    <div className="auth-input-wrap">
                      <Lock className="auth-input-icon" aria-hidden="true" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="auth-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="auth-visibility-btn"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className="auth-primary-btn">
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                <div className="auth-or-divider" aria-hidden="true">
                  <span>OR</span>
                </div>

                <p className="auth-switch-text">
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="auth-switch-link">
                    Create one.
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>

        <AuthBrandShowcase />
      </div>
    </div>
  );
}
