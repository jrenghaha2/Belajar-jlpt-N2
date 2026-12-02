import React from 'react';
import sakuraDayBg from '../assets/images/japan_sakura_day_bg_1796211019481.jpg';
import sakuraNightBg from '../assets/images/japan_sakura_night_bg_1796211020149.jpg';

interface PetalSpec {
  id: number;
  left: string;
  size: number;
  delay: string;
  duration: string;
  driftX: string;
  opacity: number;
}

// Keep drifting petals strictly near the left/right edges so they frame the viewport
// without crossing over study text or kanji canvases.
const SAKURA_PETALS: PetalSpec[] = [
  {id: 1, left: '3%', size: 13, delay: '0s', duration: '19s', driftX: '36px', opacity: 0.55},
  {id: 2, left: '8%', size: 10, delay: '-7s', duration: '23s', driftX: '-24px', opacity: 0.42},
  {id: 3, left: '13%', size: 11, delay: '-14s', duration: '21s', driftX: '28px', opacity: 0.36},
  {id: 4, left: '86%', size: 12, delay: '-4s', duration: '20s', driftX: '-32px', opacity: 0.42},
  {id: 5, left: '91%', size: 14, delay: '-11s', duration: '18s', driftX: '-40px', opacity: 0.55},
  {id: 6, left: '95%', size: 10, delay: '-16s', duration: '24s', driftX: '-22px', opacity: 0.45},
  {id: 7, left: '5%', size: 9, delay: '-10s', duration: '25s', driftX: '20px', opacity: 0.38},
  {id: 8, left: '93%', size: 11, delay: '-2s', duration: '22s', driftX: '-26px', opacity: 0.4},
];

export function JapaneseBackdrop({dark}: {dark: boolean}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-gradient-to-b from-[#fbf7f4] via-[#f8fafc] to-[#eef2f6] dark:from-[#080d1a] dark:via-[#0c1428] dark:to-[#131f38]"
    >
      {/* Light mode: Nihonga washi sakura + misty Mt. Fuji watercolor */}
      <img
        src={sakuraDayBg}
        alt=""
        referrerPolicy="no-referrer"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
          dark ? 'opacity-0' : 'opacity-95'
        }`}
      />

      {/* Dark mode: Yozakura moonlit sakura + Mt. Fuji & temple lanterns */}
      <img
        src={sakuraNightBg}
        alt=""
        referrerPolicy="no-referrer"
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
          dark ? 'opacity-90' : 'opacity-0'
        }`}
      />

      {/* Soft radial readability veil: keeps corners & horizon vibrant while calming the center */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: dark
            ? 'radial-gradient(ellipse 78% 72% at 50% 44%, rgba(9, 14, 28, 0.42) 0%, rgba(9, 14, 28, 0.14) 100%)'
            : 'radial-gradient(ellipse 78% 72% at 50% 44%, rgba(255, 253, 251, 0.46) 0%, rgba(255, 253, 251, 0.1) 100%)',
        }}
      />

      {/* Ultra-subtle traditional Seigaiha (青海波) wave craft texture */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.03] dark:opacity-[0.045]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="jp-seigaiha-pattern"
            width="64"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 32 A16 16 0 0 1 32 32 M32 32 A16 16 0 0 1 64 32 M16 16 A16 16 0 0 1 48 16 M-16 16 A16 16 0 0 1 16 16 M48 16 A16 16 0 0 1 80 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
            />
            <path
              d="M6 32 A10 10 0 0 1 26 32 M38 32 A10 10 0 0 1 58 32 M22 16 A10 10 0 0 1 42 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#jp-seigaiha-pattern)" className="text-rose-900 dark:text-sky-200" />
      </svg>

      {/* Subtle drifting sakura petals strictly along outer viewport margins */}
      <div className="absolute inset-0 overflow-hidden">
        {SAKURA_PETALS.map((petal) => (
          <svg
            key={petal.id}
            viewBox="0 0 24 24"
            width={petal.size}
            height={petal.size}
            className="jp-sakura-petal absolute -top-8"
            style={
              {
                left: petal.left,
                opacity: dark ? petal.opacity * 0.78 : petal.opacity,
                animationDelay: petal.delay,
                animationDuration: petal.duration,
                '--jp-drift-x': petal.driftX,
              } as React.CSSProperties
            }
          >
            <path
              d="M12 2 C15.5 6.2 19.5 9.8 18.2 15.2 C17.3 18.8 14.3 21.2 12 22 C9.7 21.2 6.7 18.8 5.8 15.2 C4.5 9.8 8.5 6.2 12 2 Z"
              fill={dark ? '#fbcfe8' : '#f9a8d4'}
            />
            <path
              d="M12 2 C13.2 4.5 12.6 6.4 12 7.2 C11.4 6.4 10.8 4.5 12 2 Z"
              fill={dark ? '#0f172a' : '#fff7f8'}
              fillOpacity="0.45"
            />
          </svg>
        ))}
      </div>
    </div>
  );
}
