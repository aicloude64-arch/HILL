import React from 'react';

export const TitleLockup: React.FC = () => {
  return (
    <div className="flex flex-col items-start select-none">
      <svg
        viewBox="0 0 540 124"
        className="w-full max-w-[270px] sm:max-w-[360px] md:max-w-[430px] short:max-w-[235px] h-auto drop-shadow-[0_6px_18px_rgba(2,6,23,0.45)]"
        role="img"
        aria-label="Crestline Climb"
      >
        <defs>
          <linearGradient id="crestBadgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
          <linearGradient id="titleMetal" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>

        {/* Emblem badge */}
        <g transform="translate(8, 12)">
          <rect
            x="0"
            y="0"
            width="92"
            height="92"
            rx="20"
            fill="#0F172A"
            stroke="#F59E0B"
            strokeWidth="4"
          />
          {/* Stylized mountain crest & tire track */}
          <path
            d="M14 68 L36 32 L52 52 L64 38 L80 68 Z"
            fill="url(#crestBadgeGrad)"
          />
          <path
            d="M18 74 Q46 58 76 72"
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Wheel silhouette */}
          <circle cx="56" cy="54" r="13" fill="#0F172A" stroke="#F8FAFC" strokeWidth="4" />
          <circle cx="56" cy="54" r="4" fill="#F59E0B" />
        </g>

        {/* Wordmark */}
        <text
          x="118"
          y="64"
          fill="#0F172A"
          fontFamily="'Barlow Condensed', sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="60"
          letterSpacing="1"
          transform="translate(3, 4)"
        >
          CRESTLINE
        </text>
        <text
          x="118"
          y="64"
          fill="url(#titleMetal)"
          stroke="#0F172A"
          strokeWidth="3"
          paintOrder="stroke"
          fontFamily="'Barlow Condensed', sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="60"
          letterSpacing="1"
        >
          CRESTLINE
        </text>

        <text
          x="120"
          y="104"
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth="2.5"
          paintOrder="stroke"
          fontFamily="'Barlow Condensed', sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="38"
          letterSpacing="5"
        >
          CLIMB
        </text>
      </svg>
    </div>
  );
};
