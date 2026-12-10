import React, { useId } from 'react';

interface OCRStudioIconProps {
  size?: number;
  className?: string;
}

export const OCRStudioIcon: React.FC<OCRStudioIconProps> = ({ size = 24, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `ocrstudio-bg-${uid}`;
  const beamId = `ocrstudio-beam-${uid}`;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        role="img"
        aria-label="OCR STUDIO"
      >
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0078D4" />
            <stop offset="100%" stopColor="#004E8C" />
          </linearGradient>
          <linearGradient id={beamId} x1="12" y1="33" x2="52" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Rounded Windows 11 Tile */}
        <rect x="3" y="3" width="58" height="58" rx="14" fill={`url(#${bgId})`} />

        {/* Document Sheet */}
        <path
          d="M19 14C19 12.3431 20.3431 11 22 11H38.5L47 19.5V50C47 51.6569 45.6569 53 44 53H22C20.3431 53 19 51.6569 19 50V14Z"
          fill="#FFFFFF"
        />
        <path d="M38.5 11L47 19.5H40.5C39.3954 19.5 38.5 18.6046 38.5 17.5V11Z" fill="#CBD5E1" />

        {/* Recognized Text Lines */}
        <rect x="24" y="21" width="12" height="3" rx="1.5" fill="#0078D4" />
        <rect x="24" y="27" width="18" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="24" y="38" width="17" height="2.6" rx="1.3" fill="#94A3B8" />
        <rect x="24" y="43.5" width="13" height="2.6" rx="1.3" fill="#94A3B8" />

        {/* Corner OCR Scan Brackets */}
        <path d="M13 21V15.5C13 14.1193 14.1193 13 15.5 13H20" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M51 21V15.5C51 14.1193 49.8807 13 48.5 13H44" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M13 43V48.5C13 49.8807 14.1193 51 15.5 51H20" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M51 43V48.5C51 49.8807 49.8807 51 48.5 51H44" stroke="#BAE6FD" strokeWidth="2.4" strokeLinecap="round" />

        {/* Scanner Laser Line */}
        <rect x="11" y="31.5" width="42" height="3.2" rx="1.6" fill={`url(#${beamId})`} />
        <rect x="14" y="32.4" width="36" height="1.4" rx="0.7" fill="#E0F2FE" />
      </svg>
    </div>
  );
};
