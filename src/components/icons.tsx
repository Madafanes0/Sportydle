import { useId } from 'react';
import type { SportId } from '@/game/types';

/*
 * Íconos "pixel HD": rellenos con degradado suave pero con `shape-rendering:
 * crispEdges`, así el contorno sale escalonado como pixel art.
 */

export function SportIcon({ sport, size = 56 }: { sport: SportId; size?: number }) {
  const id = useId().replace(/:/g, '');
  const common = { width: size, height: size, viewBox: '0 0 32 32', shapeRendering: 'crispEdges' as const, 'aria-hidden': true };
  if (sport === 'futbol') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`g${id}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.7" stopColor="#dcd8ea" />
            <stop offset="1" stopColor="#9a94b8" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="17" r="13" fill="#0b0814" />
        <circle cx="16" cy="16" r="12" fill={`url(#g${id})`} />
        <polygon points="16,10 21,14 19,20 13,20 11,14" fill="#1b1724" />
        <polygon points="16,4 19,6 13,6" fill="#1b1724" />
        <polygon points="4,15 7,12 8,17" fill="#1b1724" />
        <polygon points="28,15 25,12 24,17" fill="#1b1724" />
        <polygon points="9,25 12,23 13,27" fill="#1b1724" />
        <polygon points="23,25 20,23 19,27" fill="#1b1724" />
      </svg>
    );
  }
  if (sport === 'beisbol') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`g${id}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.7" stopColor="#ece6d6" />
            <stop offset="1" stopColor="#b5ab94" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="17" r="13" fill="#0b0814" />
        <circle cx="16" cy="16" r="12" fill={`url(#g${id})`} />
        <path d="M8 6 Q13 16 8 26" stroke="#d8323b" strokeWidth="1.6" fill="none" strokeDasharray="2 1.5" />
        <path d="M24 6 Q19 16 24 26" stroke="#d8323b" strokeWidth="1.6" fill="none" strokeDasharray="2 1.5" />
      </svg>
    );
  }
  if (sport === 'nfl') {
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={`g${id}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#c47a45" />
            <stop offset="0.65" stopColor="#8a4520" />
            <stop offset="1" stopColor="#4e2410" />
          </radialGradient>
        </defs>
        <g transform="rotate(-35 16 16)">
          <ellipse cx="16" cy="17" rx="14" ry="9" fill="#0b0814" />
          <ellipse cx="16" cy="16" rx="13" ry="8" fill={`url(#g${id})`} />
          <path d="M5 12 V20 M27 12 V20" stroke="#f6f1e7" strokeWidth="1.6" />
          <path d="M11 16 H21" stroke="#f6f1e7" strokeWidth="1.4" />
          <path d="M12 14 V18 M14 14 V18 M16 14 V18 M18 14 V18 M20 14 V18" stroke="#f6f1e7" strokeWidth="1" />
        </g>
      </svg>
    );
  }
  return (
    <svg {...common}>
      <defs>
        <radialGradient id={`g${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffb36b" />
          <stop offset="0.65" stopColor="#ec7424" />
          <stop offset="1" stopColor="#a13f0c" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="17" r="13" fill="#0b0814" />
      <circle cx="16" cy="16" r="12" fill={`url(#g${id})`} />
      <path d="M4 16 H28 M16 4 V28" stroke="#2a1408" strokeWidth="1.4" />
      <path d="M8 6 Q13 16 8 26 M24 6 Q19 16 24 26" stroke="#2a1408" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function Heart({ full }: { full: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width="26" height="24" viewBox="0 0 13 12" shapeRendering="crispEdges" aria-hidden>
      <defs>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={full ? '#ff9aac' : '#4a4268'} />
          <stop offset="0.5" stopColor={full ? '#ff4b6e' : '#3a3356'} />
          <stop offset="1" stopColor={full ? '#c21f47' : '#2a2442'} />
        </linearGradient>
      </defs>
      <path d="M1 2h1V1h3v1h1v1h1V2h1V1h3v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1V8H2V7H1V6H0V2z" fill="#0b0814" />
      <path d="M2 3h1V2h2v1h1v1h1V3h1V2h2v1h1v3h-1v1h-1v1h-1v1h-1v1h-1V9H5V8H4V7H3V6H2z" fill={`url(#h${id})`} />
      {full && <rect x="3" y="3" width="1" height="1" fill="#fff" opacity="0.9" />}
    </svg>
  );
}

export function Hearts({ lives, max }: { lives: number; max: number }) {
  return (
    <div className="flex gap-1" role="img" aria-label={`${lives} de ${max} vidas`}>
      {Array.from({ length: max }, (_, i) => (
        <Heart key={i} full={i < lives} />
      ))}
    </div>
  );
}
