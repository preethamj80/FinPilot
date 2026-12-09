import React from 'react';

function buildWavePath(lines, points = 72, width = 2880, period = 1440) {
  const step = width / points;
  return Array.from({ length: lines }, (_, lineIdx) => {
    const t = lines > 1 ? lineIdx / (lines - 1) - 0.5 : 0;
    const coords = [];
    for (let i = 0; i <= points; i += 1) {
      const x = Math.round(i * step);
      const angle = (2 * Math.PI * (x % period)) / period;
      const baseY =
        215 -
        78 * Math.sin(angle + 0.55) -
        28 * Math.cos(2 * angle - 0.35);
      const envelope = 42 + 34 * Math.sin(angle - 0.8 + lineIdx * 0.08);
      const twist = 14 * Math.cos(2 * angle + lineIdx * 0.24);
      const y = baseY + t * envelope + twist * t;
      coords.push(`${i === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`);
    }
    return coords.join(' ');
  });
}

function buildRibbonBand(points = 72, width = 2880, period = 1440, phaseOffset = 0, bandHalf = 36) {
  const step = width / points;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= points; i += 1) {
    const x = Math.round(i * step);
    const angle = (2 * Math.PI * (x % period)) / period;
    const centerY =
      215 -
      78 * Math.sin(angle + 0.55 + phaseOffset) -
      28 * Math.cos(2 * angle - 0.35 + phaseOffset);
    const spread = bandHalf * (0.68 + 0.38 * Math.sin(angle - 0.7 + phaseOffset));
    top.push(`${i === 0 ? 'M' : 'L'}${x} ${(centerY - spread).toFixed(1)}`);
    bottom.unshift(`L${x} ${(centerY + spread).toFixed(1)}`);
  }
  return `${top.join(' ')} ${bottom.join(' ')} Z`;
}

// Compute static periodic SVG wave geometry once at module load (zero render-time math).
const BACK_WAVE_LINES = buildWavePath(8, 72, 2880, 1440);
const FRONT_WAVE_LINES = buildWavePath(12, 72, 2880, 1440);
const BACK_RIBBON_BAND = buildRibbonBand(72, 2880, 1440, 0.35, 42);
const FRONT_RIBBON_BAND = buildRibbonBand(72, 2880, 1440, 0, 34);

function CoinEmblem({ kind }) {
  switch (kind) {
    case 'rupee':
      return (
        <svg viewBox="0 0 64 64" className="auth-coin-glyph" aria-hidden="true">
          <path
            d="M21 19H43M21 28H43M31 19C36.2 19 39.5 22.2 39.5 26.8C39.5 31.8 35.4 35.2 29.2 35.2H22L38.5 49"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'savings':
      return (
        <svg viewBox="0 0 64 64" className="auth-coin-glyph" aria-hidden="true">
          <rect
            x="17"
            y="24"
            width="30"
            height="22"
            rx="8"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <path
            d="M24 24V20C24 15.8 27.6 13 32 13C36.4 13 40 15.8 40 20V24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="35" r="3.5" fill="currentColor" />
        </svg>
      );
    case 'investment':
      return (
        <svg viewBox="0 0 64 64" className="auth-coin-glyph" aria-hidden="true">
          <rect x="17" y="34" width="6" height="14" rx="2.5" fill="currentColor" opacity="0.82" />
          <rect x="29" y="25" width="6" height="23" rx="2.5" fill="currentColor" />
          <rect x="41" y="17" width="6" height="31" rx="2.5" fill="currentColor" opacity="0.92" />
          <circle cx="44" cy="13" r="2.6" fill="#2fd19f" />
        </svg>
      );
    case 'growth':
      return (
        <svg viewBox="0 0 64 64" className="auth-coin-glyph" aria-hidden="true">
          <path
            d="M15 43L27 31L35 37L48 21"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M38 20H49V31"
            fill="none"
            stroke="#2fd19f"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'mutual-funds':
    default:
      return (
        <svg viewBox="0 0 64 64" className="auth-coin-glyph" aria-hidden="true">
          <circle cx="32" cy="24" r="9.5" fill="none" stroke="currentColor" strokeWidth="3.1" />
          <circle cx="24" cy="38" r="9.5" fill="none" stroke="currentColor" strokeWidth="3.1" opacity="0.88" />
          <circle cx="40" cy="38" r="9.5" fill="none" stroke="#2fd19f" strokeWidth="3.1" opacity="0.92" />
        </svg>
      );
  }
}

const FLOATING_COINS = [
  { id: 'c1', kind: 'rupee', tone: 'lavender', slotClass: 'auth-coin-slot--1', spinClass: 'auth-coin--spin-a' },
  { id: 'c2', kind: 'growth', tone: 'emerald', slotClass: 'auth-coin-slot--2', spinClass: 'auth-coin--spin-b' },
  { id: 'c3', kind: 'savings', tone: 'indigo', slotClass: 'auth-coin-slot--3', spinClass: 'auth-coin--spin-c' },
  { id: 'c4', kind: 'mutual-funds', tone: 'violet', slotClass: 'auth-coin-slot--4', spinClass: 'auth-coin--spin-a' },
  { id: 'c5', kind: 'investment', tone: 'lavender', slotClass: 'auth-coin-slot--5', spinClass: 'auth-coin--spin-b' },
];

const AuthBackground3D = React.memo(function AuthBackground3D() {
  return (
    <div className="auth-bg-scene" aria-hidden="true">
      {/* Static radial glows (zero runtime CSS filter blur) */}
      <div className="auth-bg-glow auth-bg-glow--tl" />
      <div className="auth-bg-glow auth-bg-glow--br" />

      {/* Upper-Left 3D Floating Orbital Element */}
      <div className="auth-orbital-wrap">
        <div className="auth-orbital-ring">
          <span className="auth-orbital-depth" />
          <div className="auth-orbital-face">
            <span className="auth-orbital-halo" />
            <span className="auth-orbital-inner-track" />
            <span className="auth-orbital-core" />
          </div>
        </div>
      </div>

      {/* Layered Flowing Sinusoidal Mesh Waves (GPU-composited transform scroll) */}
      <div className="auth-wave-stage">
        <div className="auth-wave-layer auth-wave-layer--back">
          <svg
            className="auth-wave-svg auth-wave-svg--back"
            viewBox="0 0 2880 420"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="authWaveBackGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(91, 97, 189, 0.14)" />
                <stop offset="35%" stopColor="rgba(130, 136, 245, 0.24)" />
                <stop offset="70%" stopColor="rgba(47, 209, 159, 0.08)" />
                <stop offset="100%" stopColor="rgba(91, 97, 189, 0.14)" />
              </linearGradient>
            </defs>
            <path d={BACK_RIBBON_BAND} fill="url(#authWaveBackGrad)" />
            {BACK_WAVE_LINES.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="rgba(130, 136, 245, 0.24)"
                strokeWidth="0.95"
              />
            ))}
          </svg>
        </div>

        <div className="auth-wave-layer auth-wave-layer--front">
          <svg
            className="auth-wave-svg auth-wave-svg--front"
            viewBox="0 0 2880 420"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="authWaveFrontFill" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(123, 128, 214, 0.22)" />
                <stop offset="32%" stopColor="rgba(159, 164, 223, 0.34)" />
                <stop offset="68%" stopColor="rgba(98, 104, 216, 0.28)" />
                <stop offset="100%" stopColor="rgba(123, 128, 214, 0.22)" />
              </linearGradient>
              <linearGradient id="authWaveMeshStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7f85e8" stopOpacity="0.48" />
                <stop offset="25%" stopColor="#c4c8ff" stopOpacity="0.72" />
                <stop offset="50%" stopColor="#9fa4df" stopOpacity="0.54" />
                <stop offset="75%" stopColor="#8288f5" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#7f85e8" stopOpacity="0.48" />
              </linearGradient>
            </defs>
            <path d={FRONT_RIBBON_BAND} fill="url(#authWaveFrontFill)" />
            {FRONT_WAVE_LINES.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="url(#authWaveMeshStroke)"
                strokeWidth={idx === 0 || idx === FRONT_WAVE_LINES.length - 1 ? '1.35' : '0.9'}
                opacity={0.46 + (idx % 4) * 0.12}
              />
            ))}
          </svg>
        </div>
      </div>

      {/* Floating, Rotating, Bouncing & Rolling 3D Financial Coins (lean 3-layer geometry) */}
      {FLOATING_COINS.map((coin) => (
        <div key={coin.id} className={`auth-coin-slot ${coin.slotClass}`}>
          <div className={`auth-coin ${coin.spinClass} auth-coin--${coin.tone}`}>
            <span className="auth-coin-edge" />
            <div className="auth-coin-face">
              <span className="auth-coin-inner-ring">
                <CoinEmblem kind={coin.kind} />
              </span>
            </div>
            <div className="auth-coin-back">
              <span className="auth-coin-inner-ring">
                <CoinEmblem kind={coin.kind} />
              </span>
            </div>
          </div>
          <span className="auth-coin-shadow" />
        </div>
      ))}
    </div>
  );
});

export default AuthBackground3D;
