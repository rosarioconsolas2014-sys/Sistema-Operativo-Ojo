import { useId } from 'react';

const PDFTextProIcon = ({ size = 24, className = '' }) => {
  const gradientId = `pdf-text-pro-gradient-${useId().replace(/:/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="PDF Text Pro"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
        <filter id={`${gradientId}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#111827" floodOpacity=".35" />
        </filter>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${gradientId})`} />
      <g filter={`url(#${gradientId}-shadow)`}>
        <path
          d="M19 11h17l11 11v29a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Z"
          fill="#fff"
        />
        <path d="M36 11v9a3 3 0 0 0 3 3h8" fill="#dbeafe" />
        <text
          x="20"
          y="34"
          fill="#1e3a8a"
          fontSize="10"
          fontWeight="800"
          fontFamily="Arial, sans-serif"
        >
          PDF
        </text>
        <path
          d="M21 39h18M21 43h14M21 47h10"
          fill="none"
          stroke="#60a5fa"
          strokeLinecap="round"
          strokeWidth="2"
        />
        <path
          d="M40 43h6m-3-3 3 3-3 3"
          fill="none"
          stroke="#4f46e5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
};

export { PDFTextProIcon };
