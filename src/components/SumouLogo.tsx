import { useId } from 'react';

export function BeloLogo({ className = 'w-9 h-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const goldGradId = `belo-gold-${uid}`;
  const goldDeepId = `belo-deep-${uid}`;
  const frameGradId = `belo-frame-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldGradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F9E7A8" />
          <stop offset="45%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8E6C1E" />
        </linearGradient>
        <linearGradient id={goldDeepId} x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0BC" />
          <stop offset="55%" stopColor="#CFA635" />
          <stop offset="100%" stopColor="#7A5A14" />
        </linearGradient>
        <linearGradient id={frameGradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6C768" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#D4AF37" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#E6C768" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {/* Outer beveled octagonal seal */}
      <polygon
        points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
        fill="#0E0E12"
        stroke={`url(#${frameGradId})`}
        strokeWidth="1.75"
      />
      <polygon
        points="22,8.5 42,8.5 55.5,22 55.5,42 42,55.5 22,55.5 8.5,42 8.5,22"
        stroke={`url(#${goldGradId})`}
        strokeOpacity="0.35"
        strokeWidth="0.9"
      />

      {/* Crown apex */}
      <path
        d="M23 19L27.5 14L32 18L36.5 14L41 19L39 22.5H25L23 19Z"
        fill={`url(#${goldGradId})`}
      />

      {/* Architectural Monogram B / Diamond Crest */}
      <path
        d="M22 25.5H34.5C38.6 25.5 41.5 27.9 41.5 31.3C41.5 33.7 40 35.6 37.6 36.4C40.5 37.2 42.5 39.5 42.5 42.5C42.5 46.3 39.2 49 34.8 49H22V25.5Z"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M27.2 30.2H33.5C35.2 30.2 36.3 31.1 36.3 32.4C36.3 33.7 35.2 34.6 33.5 34.6H27.2V30.2Z"
        fill={`url(#${goldDeepId})`}
      />
      <path
        d="M27.2 39.2H34.2C36.1 39.2 37.3 40.2 37.3 41.8C37.3 43.4 36.1 44.4 34.2 44.4H27.2V39.2Z"
        fill={`url(#${goldDeepId})`}
      />

      {/* Corner facet ticks */}
      <path d="M32 4V8.5M32 55.5V60M4 32H8.5M55.5 32H60" stroke={`url(#${goldGradId})`} strokeWidth="1.2" strokeOpacity="0.6" />
    </svg>
  );
}
