import { useState, useEffect } from 'react';

const LETTER_PALETTE = [
  '#0038A8', // Royal Blue
  '#051367', // Deep Royal Blue
  '#0F766E', // Himalayan Teal
  '#3B5998', // Indigo Slate
  '#15803D', // Pine Green
  '#B45309', // Warm Ochre
  '#6D28D9', // Violet
  '#BE123C', // Crimson
];

function hashCompanyColor(company: string): string {
  const normalized = company.trim().toLowerCase() || 'jobsghar';
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return LETTER_PALETTE[hash % LETTER_PALETTE.length];
}

export function CompanyLogo({
  company,
  logoUrl,
  size = 'md',
  className = '',
}: {
  company: string;
  logoUrl?: string;
  size?: 'md' | 'lg';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const initial = (company.trim().charAt(0) || 'J').toUpperCase();
  const bgColor = hashCompanyColor(company);
  const isLarge = size === 'lg';
  const boxSizeClass = isLarge ? 'w-16 h-16 sm:w-[72px] sm:h-[72px]' : 'w-12 h-12';
  const imgPx = isLarge ? 72 : 48;

  if (logoUrl && !failed) {
    return (
      <div
        className={`${boxSizeClass} ${
          isLarge ? 'rounded-2xl p-1.5 shadow-[0_2px_10px_rgba(0,56,168,0.06)]' : 'rounded-xl'
        } border border-primary-line bg-surface overflow-hidden flex items-center justify-center shrink-0 ${className}`}
      >
        <img
          src={logoUrl}
          alt={`${company} logo`}
          width={imgPx}
          height={imgPx}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${company} monogram`}
      style={{ backgroundColor: bgColor }}
      className={`${boxSizeClass} ${
        isLarge ? 'rounded-2xl text-2xl' : 'rounded-full text-lg'
      } border border-black/10 flex items-center justify-center shrink-0 text-white font-heading font-bold select-none ${className}`}
    >
      {initial}
    </div>
  );
}
