import { AlertCircle, Briefcase, FileSpreadsheet, Search } from 'lucide-react';
import { Link } from '../lib/router';
import { getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
import { IconPod } from './ui/icon-pod';
import { buttonVariants } from './ui/button';
import { ICON_TONE_META } from '../lib/iconTones';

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
          stroke="#0038A8"
          strokeWidth="2.5"
        />
        <rect x="44" y="36" width="26" height="6" rx="3" fill="var(--color-primary-hover)" />
        <rect x="44" y="49" width="34" height="4" rx="2" fill="#DCEBFA" />
        <rect x="44" y="59" width="34" height="4" rx="2" fill="#DCEBFA" />
        <rect x="44" y="69" width="24" height="4" rx="2" fill="#DCEBFA" />
        <circle cx="84" cy="78" r="16" fill="#0038A8" />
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
          stroke="#0038A8"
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
          stroke="#0038A8"
          strokeWidth="3"
        />
        <circle cx="80" cy="70" r="9" fill="#DCEBFA" />
        <circle cx="94" cy="56" r="4" fill="#F5A623" />
        <path
          d="M92 82L104 94"
          stroke="#0038A8"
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
        stroke="#0038A8"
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
        stroke="#0038A8"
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
  compact = false,
  langClass = '',
  className = '',
}: {
  variant?: EmptyStateVariant;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  compact?: boolean;
  langClass?: string;
  className?: string;
}) {
  const { lang } = useSiteLanguage();
  const titleLang = getNepaliLangAttr(title, lang);
  const descLang = getNepaliLangAttr(description, lang);

  if (compact) {
    return (
      <div
        role="alert"
        className={`glass-card rounded-2xl px-4 py-3 sm:px-5 min-h-[72px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <IconPod
            size="sm"
            look="soft"
            tone={ICON_TONE_META.urgent.tone}
            icon={AlertCircle}
            className="shrink-0"
          />
          <div className="min-w-0 space-y-0.5">
            <p lang={titleLang} className={`font-heading text-sm sm:text-[15px] font-bold text-ink leading-snug ${langClass}`}>
              {title}
            </p>
            <p lang={descLang} className={`text-xs sm:text-[13px] text-muted leading-snug line-clamp-2 ${langClass}`}>
              {description}
            </p>
          </div>
        </div>

        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className={buttonVariants({
              variant: 'secondary',
              size: 'compact',
              className: `shrink-0 w-full sm:w-auto ${langClass}`,
            })}
          >
            {actionLabel}
          </button>
        ) : actionLabel && actionTo ? (
          <Link
            to={actionTo}
            className={buttonVariants({
              variant: 'secondary',
              size: 'compact',
              className: `shrink-0 w-full sm:w-auto ${langClass}`,
            })}
          >
            {actionLabel}
          </Link>
        ) : null}
      </div>
    );
  }

  const badgeIcon =
    variant === 'tenders' ? FileSpreadsheet : variant === 'jobs' ? Briefcase : Search;

  return (
    <div
      className={`group glass-card rounded-2xl px-6 py-10 sm:p-12 text-center space-y-4 ${className}`}
    >
      <div className="dark:opacity-90">
        <EmptyStateIllustration variant={variant} />
      </div>

      <div className="flex justify-center">
        <IconPod
          size="lg"
          look="soft"
          tone={
            variant === 'tenders'
              ? ICON_TONE_META.tenders.tone
              : variant === 'jobs'
                ? ICON_TONE_META.jobs.tone
                : ICON_TONE_META.search.tone
          }
          icon={badgeIcon}
        />
      </div>

      <div className="space-y-1.5">
        <p lang={titleLang} className={`font-heading text-xl font-bold text-ink ${langClass}`}>
          {title}
        </p>
        <p lang={descLang} className={`muted-text max-w-md mx-auto leading-relaxed ${langClass}`}>
          {description}
        </p>
      </div>

      {actionLabel && onAction ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={onAction}
            className={buttonVariants({
              variant: 'primary',
              className: `w-full sm:w-auto ${langClass}`,
            })}
          >
            {actionLabel}
          </button>
        </div>
      ) : actionLabel && actionTo ? (
        <div className="pt-1">
          <Link
            to={actionTo}
            className={buttonVariants({
              variant: 'primary',
              className: `w-full sm:w-auto ${langClass}`,
            })}
          >
            {actionLabel}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
