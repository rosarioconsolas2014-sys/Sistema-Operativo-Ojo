import React from 'react';

export type LibreOfficeAppType =
  | 'libreoffice'
  | 'writer'
  | 'calc'
  | 'impress'
  | 'draw'
  | 'base'
  | 'math';

interface LibreOfficeIconProps {
  app?: LibreOfficeAppType | string;
  size?: number;
  className?: string;
}

export const LibreOfficeIcon: React.FC<LibreOfficeIconProps> = ({
  app = 'libreoffice',
  size = 32,
  className = '',
}) => {
  const normApp = (app || 'libreoffice').toLowerCase();

  switch (normApp) {
    case 'writer':
      // LibreOffice Writer: Blue theme with document lines and pen/text glyph
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="writer_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <filter id="writer_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#writer_grad)"
            filter="url(#writer_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#93c5fd" opacity="0.9" />
          {/* Document Content Lines */}
          <rect x="14" y="18" width="20" height="2.5" rx="1.25" fill="#ffffff" opacity="0.95" />
          <rect x="14" y="23.5" width="20" height="2.5" rx="1.25" fill="#ffffff" opacity="0.95" />
          <rect x="14" y="29" width="15" height="2.5" rx="1.25" fill="#ffffff" opacity="0.95" />
          <rect x="14" y="34.5" width="18" height="2.5" rx="1.25" fill="#ffffff" opacity="0.95" />
          {/* Floating 'W' symbol badge */}
          <circle cx="34" cy="34" r="7.5" fill="#1e40af" stroke="#60a5fa" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            W
          </text>
        </svg>
      );

    case 'calc':
      // LibreOffice Calc: Green theme with spreadsheet grid and chart
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="calc_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
            <filter id="calc_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#calc_grad)"
            filter="url(#calc_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#86efac" opacity="0.9" />
          {/* Table Grid Graphic */}
          <rect x="13" y="18" width="22" height="18" rx="2" fill="#ffffff" opacity="0.2" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="13" y1="24" x2="35" y2="24" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
          <line x1="13" y1="30" x2="35" y2="30" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
          <line x1="20" y1="18" x2="20" y2="36" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
          <line x1="27" y1="18" x2="27" y2="36" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
          {/* Floating 'C' symbol badge */}
          <circle cx="34" cy="34" r="7.5" fill="#166534" stroke="#4ade80" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            C
          </text>
        </svg>
      );

    case 'impress':
      // LibreOffice Impress: Amber / Orange presentation slide with chart
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="impress_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
            <filter id="impress_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#impress_grad)"
            filter="url(#impress_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#fed7aa" opacity="0.9" />
          {/* Slide projector frame */}
          <rect x="13" y="17" width="22" height="15" rx="2" fill="#ffffff" opacity="0.25" stroke="#ffffff" strokeWidth="1.2" />
          {/* Pie chart sector */}
          <circle cx="21" cy="24.5" r="4.5" fill="#ffffff" opacity="0.9" />
          <path d="M21 24.5 L24.5 21 A4.5 4.5 0 0 0 21 20 Z" fill="#9a3412" />
          {/* Mini bullet lines */}
          <line x1="28" y1="22" x2="33" y2="22" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="28" y1="26" x2="32" y2="26" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          {/* Stand */}
          <path d="M21 32L17 38M27 32L31 38M24 32V38" stroke="#fed7aa" strokeWidth="1.2" strokeLinecap="round" />
          {/* Floating 'I' badge */}
          <circle cx="34" cy="34" r="7.5" fill="#9a3412" stroke="#fb923c" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            I
          </text>
        </svg>
      );

    case 'draw':
      // LibreOffice Draw: Gold/Yellow with geometric vector shapes
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="draw_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <filter id="draw_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#draw_grad)"
            filter="url(#draw_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#fde68a" opacity="0.9" />
          {/* Vector Shapes Graphic (Circle, Rectangle, Path) */}
          <rect x="13" y="18" width="9" height="9" rx="1" fill="#ffffff" opacity="0.9" />
          <circle cx="28" cy="22" r="5" fill="#fef08a" stroke="#ffffff" strokeWidth="1.2" />
          <polygon points="18,30 24,38 12,38" fill="#ffffff" opacity="0.85" />
          {/* Floating 'D' badge */}
          <circle cx="34" cy="34" r="7.5" fill="#b45309" stroke="#fcd34d" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            D
          </text>
        </svg>
      );

    case 'base':
      // LibreOffice Base: Purple theme with relational database cylinders
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="base_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#6d28d9" />
            </linearGradient>
            <filter id="base_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#base_grad)"
            filter="url(#base_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#ddd6fe" opacity="0.9" />
          {/* Database Cylinder Stack */}
          {/* Cylinder 1 (Top) */}
          <ellipse cx="23" cy="20" rx="9" ry="3.2" fill="#ffffff" opacity="0.95" />
          {/* Cylinder 2 (Middle) */}
          <path
            d="M14 20v6c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2v-6c-2 1.5-5.2 2.4-9 2.4s-7-.9-9-2.4z"
            fill="#ede9fe"
            opacity="0.9"
          />
          {/* Cylinder 3 (Bottom) */}
          <path
            d="M14 27v6c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2v-6c-2 1.5-5.2 2.4-9 2.4s-7-.9-9-2.4z"
            fill="#c4b5fd"
            opacity="0.9"
          />
          {/* Floating 'B' badge */}
          <circle cx="34" cy="34" r="7.5" fill="#5b21b6" stroke="#a78bfa" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            B
          </text>
        </svg>
      );

    case 'math':
      // LibreOffice Math: Crimson/Rose theme with square root and formula notation
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="math_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#be123c" />
            </linearGradient>
            <filter id="math_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Base Document */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#math_grad)"
            filter="url(#math_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#fecdd3" opacity="0.9" />
          {/* Square Root and Math Symbol Formula */}
          <path
            d="M13 27L15 31L18 20H28"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="22"
            y="27"
            fill="#ffffff"
            fontSize="7"
            fontStyle="italic"
            fontWeight="bold"
            fontFamily="Times New Roman, serif"
          >
            x
          </text>
          {/* Integral / Sigma */}
          <text
            x="17"
            y="37"
            fill="#ffe4e6"
            fontSize="8"
            fontWeight="bold"
            fontFamily="Times New Roman, serif"
          >
            ∑
          </text>
          <text
            x="24"
            y="36"
            fill="#ffffff"
            fontSize="6"
            fontWeight="normal"
            fontFamily="Arial, sans-serif"
          >
            dx
          </text>
          {/* Floating 'M' badge */}
          <circle cx="34" cy="34" r="7.5" fill="#881337" stroke="#fb7185" strokeWidth="1.5" />
          <text
            x="34"
            y="37.5"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8"
            fontWeight="bold"
            fontFamily="Arial, sans-serif"
          >
            M
          </text>
        </svg>
      );

    case 'libreoffice':
    default:
      // Main LibreOffice Suite Start Center Logo: Iconic Emerald / Forest Green document with distinctive origami fold
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          className={`shrink-0 ${className}`}
        >
          <defs>
            <linearGradient id="lo_suite_grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <filter id="lo_shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity="0.25" />
            </filter>
          </defs>
          {/* Main Document Body */}
          <path
            d="M8 6C8 4.89543 8.89543 4 10 4H30L40 14V42C40 43.1046 39.1046 44 38 44H10C8.89543 44 8 43.1046 8 42V6Z"
            fill="url(#lo_suite_grad)"
            filter="url(#lo_shadow)"
          />
          {/* Folded Corner */}
          <path d="M30 4L40 14H32C30.8954 14 30 13.1046 30 12V4Z" fill="#a7f3d0" opacity="0.9" />
          {/* Inner Geometric Logo (LibreOffice multi-app symbol) */}
          <g transform="translate(14, 18)">
            <rect x="0" y="0" width="8" height="8" rx="1.5" fill="#60a5fa" />
            <rect x="11" y="0" width="8" height="8" rx="1.5" fill="#4ade80" />
            <rect x="0" y="11" width="8" height="8" rx="1.5" fill="#fb923c" />
            <rect x="11" y="11" width="8" height="8" rx="1.5" fill="#f43f5e" />
          </g>
        </svg>
      );
  }
};
