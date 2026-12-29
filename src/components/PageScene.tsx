/**
 * Small page illustration that echoes the home hero: Himalaya ridge and a
 * tiered Nepali home. Decorative only. Solid shapes, so nothing shows through.
 * `onDark` is for navy/blue bands and fades the whole drawing as one layer.
 */
export function PageScene({
  onDark = false,
  house = true,
  className = '',
}: {
  onDark?: boolean;
  house?: boolean;
  className?: string;
}) {
  const far = onDark ? 'fill-white/50' : 'fill-[#E3EBFB] dark:fill-[#17264A]';
  const near = onDark ? 'fill-white/70' : 'fill-[#D5E1F8] dark:fill-[#13203F]';
  const roof = onDark ? 'fill-white' : 'fill-[#B6C8EF] dark:fill-[#2A3C6B]';
  const wall = onDark ? 'fill-white' : 'fill-[#F7F9FE] dark:fill-[#1B2949]';
  const lit = onDark ? 'fill-[#FE8F17]' : 'fill-[#FBDDB2] dark:fill-[#8A6440]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-x-0 bottom-0 h-12 sm:h-20 ${onDark ? 'opacity-20' : ''} ${className}`}
    >
      <svg viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 w-full h-3/4">
        <path d="M0 80V58L130 32L250 52L400 18L540 48L690 26L850 54L990 16L1110 44L1200 30V80Z" className={far} />
        <path d="M0 80V66C220 48 420 76 660 62S1020 50 1200 64V80Z" className={near} />
      </svg>
      {house && (
      <svg viewBox="0 0 120 90" className="absolute right-3 sm:right-6 bottom-0 h-full w-auto">
        <path d="M24 90V54H96V90Z M40 38V26H80V38Z" className={wall} />
        <path d="M8 56L24 38H96L112 56Z M28 28L60 8L92 28Z" className={roof} />
        <circle cx="60" cy="7" r="4" className={lit} />
        <path d="M50 90V72a10 10 0 0 1 20 0v18Z M33 63h11v11H33Z M76 63h11v11H76Z M54 29h12v8H54Z" className={lit} />
      </svg>
      )}
    </div>
  );
}
