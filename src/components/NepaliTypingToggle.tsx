import { Languages } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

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
          ? 'bg-[#EAF3FC] border-primary text-primary-dark'
          : 'bg-white border-[#E2ECF7] text-[#1F2A37] hover:bg-[#EAF3FC] hover:border-primary'
      }`}
    >
      <Languages className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{common.nepaliTypingLabel}</span>
      <span
        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
          enabled ? 'bg-primary text-on-primary' : 'bg-[#F1F5F9] text-muted'
        }`}
      >
        {enabled ? common.nepaliTypingOn : common.nepaliTypingOff}
      </span>
    </button>
  );
}
