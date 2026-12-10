import React, { useId } from 'react';

export const VoiceStudioIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => {
  const gradId = `voicestudio-grad-${useId().replace(/:/g, '')}`;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        role="img"
        aria-label="VOICE STUDIO"
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0067C0" />
            <stop offset="60%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#4CC2FF" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="15" fill={`url(#${gradId})`} />
        <rect x="15" y="27" width="4" height="10" rx="2" fill="#ffffff" />
        <rect x="23" y="20" width="4" height="24" rx="2" fill="#ffffff" />
        <rect x="31" y="14" width="4" height="36" rx="2" fill="#ffffff" />
        <rect x="39" y="21" width="4" height="22" rx="2" fill="#ffffff" />
        <rect x="47" y="26" width="4" height="12" rx="2" fill="#ffffff" />
      </svg>
    </div>
  );
};
