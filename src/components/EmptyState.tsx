import { Briefcase, FileSpreadsheet, Search } from 'lucide-react';
import { Link } from '../lib/router';
import { IconBadge } from './IconBadge';

export type EmptyStateVariant = 'tenders' | 'search' | 'jobs';

function EmptyStateIllustration({ variant }: { variant: EmptyStateVariant }) {
  if (variant === 'tenders') {
    return (
      <svg
        width="128"
        height="120"
        viewBox="0 0 128 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-32 h-[120px] mx-auto"
      >
        <circle cx="64" cy="60" r="46" fill="#DCEBFA" />
        <rect
          x="34"
          y="24"
          width="54"
          height="70"
          rx="8"
          fill="#FFFFFF"
          stroke="#00015E"
          strokeWidth="2.5"
        />
        <rect x="44" y="36" width="26" height="6" rx="3" fill="var(--color-primary-hover)" />
        <rect x="44" y="49" width="34" height="4" rx="2" fill="#DCEBFA" />
        <rect x="44" y="59" width="34" height="4" rx="2" fill="#DCEBFA" />
        <rect x="44" y="69" width="24" height="4" rx="2" fill="#DCEBFA" />
        <circle cx="84" cy="78" r="16" fill="#00015E" />
        <circle cx="84" cy="78" r="7" fill="#F5A623" />
        <path
          d="M84 65V69M84 87V91M71 78H75M93 78H97"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === 'search') {
    return (
      <svg
        width="128"
        height="120"
        viewBox="0 0 128 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-32 h-[120px] mx-auto"
      >
        <circle cx="64" cy="60" r="46" fill="#DCEBFA" />
        <rect
          x="28"
          y="30"
          width="60"
          height="48"
          rx="8"
          fill="#FFFFFF"
          stroke="#00015E"
          strokeWidth="2.5"
        />
        <rect x="38" y="42" width="32" height="5" rx="2.5" fill="var(--color-primary-hover)" />
        <rect x="38" y="53" width="38" height="4" rx="2" fill="#DCEBFA" />
        <rect x="38" y="63" width="26" height="4" rx="2" fill="#DCEBFA" />
        <circle
          cx="80"
          cy="70"
          r="17"
          fill="#FFFFFF"
          stroke="#00015E"
          strokeWidth="3"
        />
        <circle cx="80" cy="70" r="9" fill="#DCEBFA" />
        <circle cx="94" cy="56" r="4" fill="#F5A623" />
        <path
          d="M92 82L104 94"
          stroke="#00015E"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width="128"
      height="120"
      viewBox="0 0 128 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="w-32 h-[120px] mx-auto"
    >
      <circle cx="64" cy="60" r="46" fill="#DCEBFA" />
      <path
        d="M50 38V33C50 30.2386 52.2386 28 55 28H73C75.7614 28 78 30.2386 78 33V38"
        stroke="#00015E"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect
        x="28"
        y="38"
        width="72"
        height="52"
        rx="10"
        fill="#FFFFFF"
        stroke="#00015E"
        strokeWidth="2.8"
      />
      <path d="M28 58H100" stroke="var(--color-primary-hover)" strokeWidth="2.5" />
      <rect x="57" y="52" width="14" height="12" rx="3" fill="#F5A623" />
      <rect x="40" y="70" width="48" height="4" rx="2" fill="#DCEBFA" />
    </svg>
  );
}

export function EmptyState({
  variant = 'search',
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  langClass = '',
  className = '',
}: {
  variant?: EmptyStateVariant;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  langClass?: string;
  className?: string;
}) {
  const badgeIcon =
    variant === 'tenders' ? (
      <FileSpreadsheet className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
    ) : variant === 'jobs' ? (
      <Briefcase className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
    ) : (
      <Search className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
    );

  return (
    <div
      className={`group bg-white rounded-2xl border border-[#E2ECF7] px-6 py-10 sm:p-12 text-center space-y-4 ${className}`}
    >
      <EmptyStateIllustration variant={variant} />

      <div className="flex justify-center">
        <IconBadge size="md" tone={variant === 'tenders' ? 'amber' : 'blue'}>
          {badgeIcon}
        </IconBadge>
      </div>

      <div className="space-y-1.5">
        <p className={`font-heading text-xl font-bold text-[#1F2A37] ${langClass}`}>
          {title}
        </p>
        <p className={`muted-text max-w-md mx-auto leading-relaxed ${langClass}`}>
          {description}
        </p>
      </div>

      {actionLabel && onAction ? (
        <div className="pt-1">
          <button type="button" onClick={onAction} className={`btn-primary ${langClass}`}>
            {actionLabel}
          </button>
        </div>
      ) : actionLabel && actionTo ? (
        <div className="pt-1">
          <Link to={actionTo} className={`btn-primary ${langClass}`}>
            {actionLabel}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
