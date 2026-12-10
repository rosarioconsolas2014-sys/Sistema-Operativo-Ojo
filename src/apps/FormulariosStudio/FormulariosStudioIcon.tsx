import React, { useId } from 'react';

interface FormulariosStudioIconProps {
  size?: number;
  className?: string;
}

export const FormulariosStudioIcon: React.FC<FormulariosStudioIconProps> = ({
  size = 24,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const tileGrad = `fs-tile-${uid}`;
  const penGrad = `fs-pen-${uid}`;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        role="img"
        aria-label="Formularios Studio"
      >
        <defs>
          <linearGradient id={tileGrad} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id={penGrad} x1="36" y1="24" x2="56" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>

        <rect x="3" y="3" width="58" height="58" rx="14" fill={`url(#${tileGrad})`} />

        {/* Back Document */}
        <rect x="17" y="10" width="28" height="38" rx="3.5" fill="#DBEAFE" opacity="0.55" />

        {/* Primary Form Sheet */}
        <path
          d="M14 15C14 13.3431 15.3431 12 17 12H36L44 20V50C44 51.6569 42.6569 53 41 53H17C15.3431 53 14 51.6569 14 50V15Z"
          fill="#FFFFFF"
        />
        <path d="M36 12L44 20H38C36.8954 20 36 19.1046 36 18V12Z" fill="#93C5FD" />

        {/* Form Fields & Checkboxes */}
        <rect x="19" y="21" width="13" height="3" rx="1.5" fill="#1D4ED8" />
        <rect x="19" y="28" width="20" height="4.5" rx="1.5" fill="#EFF6FF" stroke="#3B82F6" strokeWidth="1.2" />
        <rect x="19" y="35.5" width="20" height="4.5" rx="1.5" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.2" />

        {/* Check & signature */}
        <rect x="19" y="43" width="5.5" height="5.5" rx="1.2" fill="#10B981" />
        <path d="M20.5 45.8L21.8 47.1L23.8 44.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M27.5 47C29.5 44 31.5 48 34 45.5C35 44.5 36.5 46.8 38.5 46" stroke="#1E3A8A" strokeWidth="1.5" strokeLinecap="round" />

        {/* Pen Accent */}
        <g transform="rotate(-35 47 38)">
          <rect x="44" y="24" width="6.5" height="24" rx="2" fill={`url(#${penGrad})`} />
          <path d="M44 48L47.25 54L50.5 48H44Z" fill="#FEF3C7" />
        </g>
      </svg>
    </div>
  );
};
