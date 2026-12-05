import type { CSSProperties } from 'react';
import { JobCategoryIcon } from '../lib/domainIcons';
import type { JobCategory } from '../types/portal';

const PENNANT_COLORS = [
  '#2F73BF', // muted blue
  '#FFFFFF', // white (bordered with #D3E4F6)
  '#D1495B', // red
  '#4CAF8E', // green
  '#F5A623', // yellow
];

function PrayerFlagCorner({ side }: { side: 'left' | 'right' }) {
  // 8 pennants along a gentle quadratic curve; on phones (<sm) show 4 (every other one)
  const points = [
    { x: 26, y: 18, phone: true },
    { x: 60, y: 27, phone: false },
    { x: 96, y: 34, phone: true },
    { x: 134, y: 38, phone: false },
    { x: 172, y: 39, phone: true },
    { x: 210, y: 37, phone: false },
    { x: 248, y: 31, phone: true },
    { x: 284, y: 22, phone: false },
  ];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 84"
      className={`pointer-events-none select-none absolute top-0 ${
        side === 'left' ? 'left-0' : 'right-0 -scale-x-100'
      } w-[132px] sm:w-[300px] h-[44px] sm:h-[84px]`}
    >
      <path
        d="M-4 8 Q 152 54 316 10"
        fill="none"
        stroke="#9BBCE0"
        strokeWidth="1.25"
      />
      {points.map((pt, idx) => {
        const fill = PENNANT_COLORS[idx % PENNANT_COLORS.length];
        const isWhite = fill === '#FFFFFF';
        const duration = `${(4.1 + (idx % 5) * 0.42).toFixed(2)}s`;
        const delay = `${(-0.6 * idx).toFixed(2)}s`;
        return (
          <g
            key={idx}
            className={`${pt.phone ? '' : 'hidden sm:block'} hero-pennant`}
            style={
              {
                '--sway-duration': duration,
                '--sway-delay': delay,
              } as CSSProperties
            }
          >
            <polygon
              points={`${pt.x - 10},${pt.y} ${pt.x + 10},${pt.y} ${pt.x},${pt.y + 19}`}
              fill={fill}
              stroke={isWhite ? '#D3E4F6' : 'none'}
              strokeWidth={isWhite ? '1' : undefined}
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </svg>
  );
}

const FLOATING_CHIPS: Array<{
  category: JobCategory;
  label: string;
  posClass: string;
  duration: string;
  delay: string;
}> = [
  {
    category: 'IT',
    label: 'IT',
    posClass: 'left-4 xl:left-10 top-[148px]',
    duration: '6.4s',
    delay: '0s',
  },
  {
    category: 'Banking & Finance',
    label: 'Banking',
    posClass: 'left-10 xl:left-20 top-[214px]',
    duration: '7.4s',
    delay: '-2.1s',
  },
  {
    category: 'Education',
    label: 'Education',
    posClass: 'left-3 xl:left-8 top-[282px]',
    duration: '6.8s',
    delay: '-4.2s',
  },
  {
    category: 'Health',
    label: 'Health',
    posClass: 'right-4 xl:right-10 top-[148px]',
    duration: '7.2s',
    delay: '-1.3s',
  },
  {
    category: 'NGO/INGO',
    label: 'NGO',
    posClass: 'right-10 xl:right-20 top-[214px]',
    duration: '6.2s',
    delay: '-3.4s',
  },
  {
    category: 'Engineering',
    label: 'Engineering',
    posClass: 'right-3 xl:right-8 top-[282px]',
    duration: '7.8s',
    delay: '-5.1s',
  },
];

export function HeroScene() {
  return (
    <>
      {/* Prayer flags in top-left and top-right corners */}
      <PrayerFlagCorner side="left" />
      <PrayerFlagCorner side="right" />

      {/* Slow-drifting soft white clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-[180px] overflow-hidden"
      >
        <svg
          viewBox="0 0 120 44"
          className="hero-cloud absolute top-8 left-0 w-24 sm:w-32 opacity-70"
          style={{ '--cloud-duration': '52s', '--cloud-delay': '-14s' } as CSSProperties}
        >
          <path
            d="M20 34h76a12 12 0 0 0 2-23.8A18 18 0 0 0 64 10a15 15 0 0 0-28 5.2A10 10 0 0 0 20 34Z"
            fill="#FFFFFF"
          />
        </svg>
        <svg
          viewBox="0 0 120 44"
          className="hero-cloud absolute top-20 left-0 w-20 sm:w-28 opacity-55"
          style={{ '--cloud-duration': '66s', '--cloud-delay': '-42s' } as CSSProperties}
        >
          <path
            d="M22 34h72a11 11 0 0 0 2-21.8A16 16 0 0 0 64 11a14 14 0 0 0-26 5A10 10 0 0 0 22 34Z"
            fill="#FFFFFF"
          />
        </svg>
        <svg
          viewBox="0 0 120 44"
          className="hidden sm:block hero-cloud absolute top-14 left-0 w-24 opacity-60"
          style={{ '--cloud-duration': '46s', '--cloud-delay': '-28s' } as CSSProperties}
        >
          <path
            d="M18 34h80a11 11 0 0 0 1-21.9A17 17 0 0 0 66 10a14 14 0 0 0-27 5.5A10 10 0 0 0 18 34Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Desktop-only floating category chips flanking the search area */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none select-none absolute inset-0 max-w-[1260px] mx-auto"
      >
        {FLOATING_CHIPS.map((chip) => (
          <div
            key={chip.label}
            className={`hero-float-chip absolute ${chip.posClass} h-9 px-3 rounded-full bg-white/95 border border-[#D3E4F6] shadow-[0_6px_18px_rgba(30,78,140,0.08)] flex items-center gap-1.5 text-[12px] font-medium text-[#1E4E8C]`}
            style={
              {
                '--chip-duration': chip.duration,
                '--chip-delay': chip.delay,
              } as CSSProperties
            }
          >
            <JobCategoryIcon category={chip.category} size={16} />
            <span>{chip.label}</span>
          </div>
        ))}
      </div>

      {/* Layered Himalayan Sunrise ridges at bottom of hero */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-[140px] sm:h-[240px] overflow-visible"
      >
        <defs>
          <radialGradient id="jgSunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5A623" stopOpacity="0.25" />
            <stop offset="55%" stopColor="#F5A623" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#F5A623" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="jgRidgeFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DCEBFA" />
            <stop offset="100%" stopColor="#EDF5FD" />
          </linearGradient>
          <linearGradient id="jgRidgeMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A9CBEF" />
            <stop offset="100%" stopColor="#D2E5F9" />
          </linearGradient>
          <linearGradient id="jgRidgeNear" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7FB0E4" />
            <stop offset="100%" stopColor="#B5D3F3" />
          </linearGradient>
        </defs>

        {/* Soft amber sunrise glow behind the tallest peak */}
        <circle cx="912" cy="96" r="125" fill="url(#jgSunGlow)" />

        {/* Far ridge + snow caps on 3 tallest peaks */}
        <g className="hero-ridge-back">
          <path
            d="M0 240V162L118 112L224 146L368 72L494 132L628 54L764 124L912 42L1044 114L1178 66L1308 118L1440 84V240H0Z"
            fill="url(#jgRidgeFar)"
          />
          <path d="M336 89L368 72L399 88L382 84L368 91L354 84Z" fill="#FFFFFF" fillOpacity="0.9" />
          <path d="M589 75L628 54L665 73L646 69L628 77L609 69Z" fill="#FFFFFF" fillOpacity="0.92" />
          <path d="M868 66L912 42L953 64L933 60L912 69L891 60Z" fill="#FFFFFF" fillOpacity="0.94" />
        </g>

        {/* Mid ridge */}
        <path
          d="M0 240V182L152 134L290 166L442 108L586 154L742 98L888 150L1036 106L1182 156L1324 118L1440 152V240H0Z"
          fill="url(#jgRidgeMid)"
        />

        {/* Near ridge (kept low so stats row has >= 24px clearance above) */}
        <path
          className="hero-ridge-front"
          d="M0 240V202L148 164L286 190L432 142L566 184L708 134L846 180L992 140L1136 186L1286 152L1440 190V240H0Z"
          fill="url(#jgRidgeNear)"
        />
      </svg>
    </>
  );
}
