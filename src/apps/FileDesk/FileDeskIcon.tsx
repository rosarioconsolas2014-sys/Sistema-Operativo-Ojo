import React, { useId } from 'react';

interface FileDeskIconProps {
  size?: number;
  className?: string;
}

export const FileDeskIcon: React.FC<FileDeskIconProps> = ({ size = 24, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `filedesk-bg-${uid}`;
  const cardId = `filedesk-card-${uid}`;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        role="img"
        aria-label="FileDesk"
      >
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="52%" stopColor="#D92B3A" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
          <linearGradient id={cardId} x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#FFE4E6" />
          </linearGradient>
        </defs>

        <rect x="3" y="3" width="58" height="58" rx="15" fill={`url(#${bgId})`} />
        <rect
          x="3.75"
          y="3.75"
          width="56.5"
          height="56.5"
          rx="14.25"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />

        {/* Stylized Folder + P2P bidirectional sync emblem */}
        <path
          d="M15 22C15 19.7909 16.7909 18 19 18H27.5L31 22H45C47.2091 22 49 23.7909 49 26V42C49 44.2091 47.2091 46 45 46H19C16.7909 46 15 44.2091 15 42V22Z"
          fill={`url(#${cardId})`}
        />

        {/* Bidirectional transfer arrows */}
        <path
          d="M23 31H39M39 31L35 27M39 31L35 35"
          stroke="#D92B3A"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M41 38H25M25 38L29 34M25 38L29 42"
          stroke="#9F1239"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
