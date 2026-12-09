import React from 'react';
import { Activity, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';

const DECORATIVE_BARS = [38, 56, 48, 72, 62, 86];

const AuthBrandShowcase = React.memo(function AuthBrandShowcase() {
  return (
    <aside className="auth-showcase" aria-label="FinPilot financial intelligence preview">
      <div className="auth-showcase-arc" aria-hidden="true" />

      <div className="auth-showcase-center">
        {/* Top icon cluster */}
        <div className="auth-pill-icons" aria-hidden="true">
          <span className="auth-pill-icon">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span className="auth-pill-icon auth-pill-icon--featured">
            <TrendingUp className="w-5 h-5" />
          </span>
          <span className="auth-pill-icon">
            <Sparkles className="w-4 h-4" />
          </span>
        </div>

        {/* Floating financial analytics card with decorative charts (zero fake balances/returns) */}
        <div className="auth-analytics-card">
          <div className="auth-analytics-card__head">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={30} variant="circle" />
              <div>
                <span className="text-xs font-bold text-white block leading-tight">
                  FinPilot Analytics
                </span>
                <span className="text-[10px] text-[#9fa4df] block">
                  Smart Cashflow &amp; Insights
                </span>
              </div>
            </div>
            <span className="auth-analytics-status">
              <i aria-hidden="true" />
              <span>Active</span>
            </span>
          </div>

          <div className="auth-charts-grid">
            {/* Lavender/Violet decorative line graph with subtle grid lines */}
            <div className="auth-mini-chart-box">
              <div className="auth-mini-chart-label">
                <span>Cashflow Trend</span>
                <Activity className="w-3.5 h-3.5 text-[#a5abff]" aria-hidden="true" />
              </div>
              <svg
                viewBox="0 0 180 78"
                className="w-full h-[76px] overflow-visible"
                role="img"
                aria-label="Illustrative cashflow trend curve"
              >
                <defs>
                  <linearGradient id="authLineFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9fa4df" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#8288f5" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="authLineStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#9fa4df" />
                    <stop offset="100%" stopColor="#c4c8ff" />
                  </linearGradient>
                </defs>
                {/* Subtle horizontal grid lines */}
                <line x1="0" y1="16" x2="180" y2="16" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 4" />
                <line x1="0" y1="38" x2="180" y2="38" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 4" />
                <line x1="0" y1="60" x2="180" y2="60" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 4" />

                {/* Area fill & smooth violet/lavender curve */}
                <path
                  d="M4 58 C 30 56, 42 40, 68 42 C 94 44, 108 24, 134 26 C 154 27, 166 15, 176 12 L 176 74 L 4 74 Z"
                  fill="url(#authLineFill)"
                  className="auth-chart-area-reveal"
                />
                <path
                  d="M4 58 C 30 56, 42 40, 68 42 C 94 44, 108 24, 134 26 C 154 27, 166 15, 176 12"
                  fill="none"
                  stroke="url(#authLineStroke)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  pathLength="100"
                  className="auth-chart-line-draw"
                />
                <circle cx="68" cy="42" r="5" fill="#c4c8ff" className="auth-chart-point-halo auth-chart-point-halo--1" />
                <circle cx="68" cy="42" r="2.6" fill="#c4c8ff" className="auth-chart-point auth-chart-point--1" />
                <circle cx="134" cy="26" r="5" fill="#c4c8ff" className="auth-chart-point-halo auth-chart-point-halo--2" />
                <circle cx="134" cy="26" r="2.6" fill="#c4c8ff" className="auth-chart-point auth-chart-point--2" />
                <circle cx="176" cy="12" r="7" fill="#2fd19f" className="auth-chart-dot-halo" />
                <circle cx="176" cy="12" r="3.8" fill="#2fd19f" stroke="#0b1328" strokeWidth="1.5" className="auth-chart-dot-glow" />
              </svg>
            </div>

            {/* Secondary chart with subtle grid lines */}
            <div className="auth-mini-chart-box">
              <div className="auth-mini-chart-label">
                <span>Monthly Pace</span>
                <span className="text-[10px] text-[#6ee7c0] font-semibold">Balanced</span>
              </div>
              <svg
                viewBox="0 0 120 78"
                className="w-full h-[76px]"
                role="img"
                aria-label="Illustrative monthly activity bars"
              >
                <defs>
                  <linearGradient id="authBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a5abff" />
                    <stop offset="100%" stopColor="rgba(130, 136, 245, 0.35)" />
                  </linearGradient>
                  <linearGradient id="authBarAccent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2fd19f" />
                    <stop offset="100%" stopColor="rgba(47, 209, 159, 0.35)" />
                  </linearGradient>
                </defs>
                {/* Subtle grid lines */}
                <line x1="0" y1="16" x2="120" y2="16" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 3" />
                <line x1="0" y1="38" x2="120" y2="38" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 3" />
                <line x1="0" y1="60" x2="120" y2="60" stroke="rgba(159,164,223,0.16)" strokeDasharray="3 3" />

                {DECORATIVE_BARS.map((pct, idx) => {
                  const barHeight = Math.round((pct / 100) * 54);
                  const x = 8 + idx * 18;
                  const y = 68 - barHeight;
                  const isAccent = idx === DECORATIVE_BARS.length - 1;
                  return (
                    <rect
                      key={idx}
                      x={x}
                      y={y}
                      width="10"
                      height={barHeight}
                      rx="4"
                      fill={isAccent ? 'url(#authBarAccent)' : 'url(#authBarGrad)'}
                      className={`auth-bar-rect${isAccent ? ' auth-bar-rect--accent' : ''}`}
                      style={{ '--bar-delay': `${idx * 90}ms` }}
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Prominent heading & description */}
        <div className="auth-showcase-copy">
          <h2>Your Money. Your Goals. Your Future.</h2>
          <p>
            Take control of your finances with intelligent insights, smarter budgeting and personalized financial guidance.
          </p>
        </div>
      </div>

      <div className="auth-showcase-footer">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2fd19f]" aria-hidden="true" />
          Local SQLite Vault
        </span>
        <span>Session &amp; CSRF Protected</span>
      </div>
    </aside>
  );
});

export default AuthBrandShowcase;
