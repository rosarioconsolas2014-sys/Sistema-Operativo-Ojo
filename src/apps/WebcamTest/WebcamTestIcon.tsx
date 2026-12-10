import React, { useId } from 'react';

export const WebcamTestIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => {
  const gradId = `webcam-grad-${useId().replace(/:/g, '')}`;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        role="img"
        aria-label="Webcam Test"
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="15" fill={`url(#${gradId})`} />
        <circle cx="32" cy="30" r="16" fill="#0f172a" stroke="#e2e8f0" strokeWidth="2.5" />
        <circle cx="32" cy="30" r="9" fill="#1e293b" stroke="#60a5fa" strokeWidth="2" />
        <circle cx="32" cy="30" r="4" fill="#93c5fd" />
        <circle cx="48" cy="16" r="3" fill="#22c55e" />
        <path
          d="M22 50H42"
          stroke="#e2e8f0"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
