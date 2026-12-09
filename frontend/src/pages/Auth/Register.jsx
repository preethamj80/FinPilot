import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import AuthBackground3D from '../../components/auth/AuthBackground3D';
import AuthBrandShowcase from '../../components/auth/AuthBrandShowcase';
import BrandLogo from '../../components/common/BrandLogo';
import './Auth.css';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { register } = useAuth();
  const { notify } = useFinance();
  const navigate = useNavigate();

  const rules = useMemo(() => {
    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      number: /[0-9]/.test(password),
      matches: password.length > 0 && password === confirmPassword,
    };
  }, [password, confirmPassword]);

  const strength = useMemo(() => {
    if (!password) return { level: 0, label: 'None', color: 'bg-slate-600', text: 'text-slate-400' };
    let score = 0;
    if (rules.length) score += 1;
    if (rules.uppercase) score += 1;
    if (rules.number) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    if (password.length >= 12) score += 1;

    if (score <= 1) return { level: 1, label: 'Weak', color: 'bg-rose-500', text: 'text-rose-400' };
    if (score === 2) return { level: 2, label: 'Fair', color: 'bg-amber-500', text: 'text-amber-400' };
    if (score === 3) return { level: 3, label: 'Good', color: 'bg-indigo-400', text: 'text-indigo-300' };
    return { level: 4, label: 'Strong', color: 'bg-emerald-400', text: 'text-emerald-400' };
  }, [password, rules]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!rules.length || !rules.uppercase || !rules.number) {
      setError('Please meet all password requirements before continuing.');
      return;
    }

    if (!rules.matches) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await register(fullName.trim(), email.trim(), password, confirmPassword);
      notify('Account created successfully! Welcome to FinPilot.', 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-stage">
      <AuthBackground3D />
      <div className="auth-shell">
        <div className="auth-panel-left auth-panel-left--register">
          <div className="auth-form-inner">
            <div className="auth-brand-header !mb-4">
              <div className="auth-logo-badge !w-11 !h-11 !mb-2.5">
                <BrandLogo size={34} variant="bare" />
              </div>
              <span className="auth-brand-kicker">FinPilot</span>
              <h1>Create your account</h1>
              <p>Take control of your money and build a smarter financial future.</p>
            </div>

            {error && (
              <div className="auth-error-banner !mb-3" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form-stack !gap-2.5">
              <div className="auth-field">
                <label htmlFor="register-name">Full name</label>
                <div className="auth-input-wrap">
                  <User className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="register-name"
                    type="text"
                    required
                    autoFocus
                    autoComplete="name"
                    placeholder="Your legal or preferred name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="auth-input auth-input--compact"
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="register-email">Email address</label>
                <div className="auth-input-wrap">
                  <Mail className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="register-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="auth-input auth-input--compact"
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="register-password">Password</label>
                <div className="auth-input-wrap">
                  <Lock className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="auth-input auth-input--compact"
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

              <div className="auth-field">
                <label htmlFor="register-confirm">Confirm password</label>
                <div className="auth-input-wrap">
                  <Lock className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="register-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="auth-input auth-input--compact"
                  />
                </div>
              </div>

              {password && (
                <div className="auth-strength-box space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Security Strength</span>
                    <span className={`font-bold ${strength.text}`}>{strength.label}</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${strength.color} transition-all duration-300`}
                      style={{ width: `${(strength.level / 4) * 100}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1 pt-0.5 text-slate-400">
                    <div className="flex items-center gap-1.5">
                      {rules.length ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                      <span className={rules.length ? 'text-emerald-300' : ''}>8+ chars</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rules.uppercase ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                      <span className={rules.uppercase ? 'text-emerald-300' : ''}>Uppercase</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rules.number ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                      <span className={rules.number ? 'text-emerald-300' : ''}>Number (0-9)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rules.matches ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-slate-500" />}
                      <span className={rules.matches ? 'text-emerald-300' : ''}>Match</span>
                    </div>
                  </div>
                </div>
              )}

              <button type="submit" disabled={loading} className="auth-primary-btn !h-11 !mt-2">
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Create FinPilot Account</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="auth-or-divider !my-3.5" aria-hidden="true">
              <span>OR</span>
            </div>

            <p className="auth-switch-text">
              Already have an account?{' '}
              <Link to="/login" className="auth-switch-link">
                Sign in
              </Link>
            </p>
          </div>
        </div>

        <AuthBrandShowcase />
      </div>
    </div>
  );
}
