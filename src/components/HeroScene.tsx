import { DhakaPatternOverlay } from './DhakaPattern';

/**
 * Home hero background matching PageHeader:
 * - Subtle 5% blue Dhaka geometric pattern
 * - Clean 2-layer Himalayan ridge motif along the bottom
 */
export function HeroScene() {
  return (
    <>
      <DhakaPatternOverlay stroke="#2F73BF" className="opacity-[0.05]" />

      {/* Subtle decorative Himalayan ridge motif (matching PageHeader) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-24 sm:h-36 opacity-80"
      >
        <path
          d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
          fill="#DCEBFA"
        />
        <path
          d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
          fill="#EAF3FC"
        />
      </svg>
    </>
  );
}
