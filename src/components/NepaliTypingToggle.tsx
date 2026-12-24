import { Languages } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { Icon } from './ui/icon';

export function NepaliTypingToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onToggle}
      className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
        enabled
          ? 'bg-primary-soft border-primary text-primary-text'
          : 'bg-surface border-primary-line text-ink hover:bg-primary-soft hover:border-primary'
      }`}
    >
      <Icon icon={Languages} size="md" tone="blue" />
      <span lang={lang === 'ne' ? 'ne' : undefined}>{common.nepaliTypingLabel}</span>
      <span
        lang={lang === 'ne' ? 'ne' : undefined}
        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
          enabled ? 'bg-primary text-on-primary' : 'bg-primary-soft text-muted'
        }`}
      >
        {enabled ? common.nepaliTypingOn : common.nepaliTypingOff}
      </span>
    </button>
  );
}

export function NepaliTypingPreview({
  preview,
  onApply,
}: {
  preview: string;
  onApply: (nepaliText: string) => void;
}) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;

  if (!preview) return null;

  return (
    <div className="mt-1.5 rounded-xl border border-primary-line bg-primary-soft px-3 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-sm text-ink leading-[1.45] tracking-normal break-words min-w-0">
          <span lang="ne" className="font-semibold text-primary-text">नेपाली: </span>
          <span lang="ne">{preview}</span>
        </p>
        <button
          type="button"
          onClick={() => onApply(preview)}
          className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 shrink-0"
        >
          {common.useNepaliTextBtn}
        </button>
      </div>
      <p className="text-xs text-muted leading-[1.45] tracking-normal">
        {common.nepaliPreviewHint}
      </p>
    </div>
  );
}
