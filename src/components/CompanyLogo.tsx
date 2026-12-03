import { useState, useEffect } from 'react';

const LETTER_PALETTE = [
  '#1E4E8C', // Deep Blue
  '#2E6DB4', // Royal Blue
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
  className = '',
}: {
  company: string;
  logoUrl?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const initial = (company.trim().charAt(0) || 'J').toUpperCase();
  const bgColor = hashCompanyColor(company);

  if (logoUrl && !failed) {
    return (
      <div
        className={`w-12 h-12 rounded-xl border border-[#E2ECF7] bg-white overflow-hidden flex items-center justify-center shrink-0 ${className}`}
      >
        <img
          src={logoUrl}
          alt={`${company} logo`}
          width={48}
          height={48}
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
      className={`w-12 h-12 rounded-full border border-black/10 flex items-center justify-center shrink-0 text-white font-heading text-lg font-bold select-none ${className}`}
    >
      {initial}
    </div>
  );
}
