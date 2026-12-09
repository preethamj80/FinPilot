import React from 'react';

export default function BrandLogo({ size = 38, className = '', variant = 'circle' }) {
  const radiusClass = variant === 'circle' ? 'rounded-full' : variant === 'bare' ? '' : 'rounded-2xl';
  const bgStyle = variant === 'bare'
    ? undefined
    : { background: 'linear-gradient(145deg, #2d336b 0%, #3d438a 100%)' };
  return (
    <span
      role="img"
      aria-label="FinPilot logo"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${radiusClass} ${variant === 'bare' ? '' : 'shadow-sm'} ${className}`}
      style={{
        width: size,
        height: size,
        ...bgStyle,
      }}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: size * 0.62, height: size * 0.62 }}
        aria-hidden="true"
      >
        <path
          d="M8 10L15.5 26L20.5 14.5L26 26L28.5 10"
          stroke="#FFFFFF"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 10L18 22L23.5 10"
          stroke="rgba(255,255,255,0.68)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
