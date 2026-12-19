import { Globe } from 'lucide-react';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

export function LanguageSwitch({
  variant = 'light',
  compact = false,
  className = '',
}: {
  variant?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}) {
  const { lang, setLang, isNepaliOnly } = useSiteLanguage();
  if (isNepaliOnly) return null;
  const ariaLabel = SITE_COPY[lang].common.languageSwitchAria;

  if (compact) {
    const isDark = variant === 'dark';
    const compactContainer = isDark
      ? 'border-white/25 bg-white/10 shadow-[inset_0_1px_2px_rgba(15,23,42,0.18)]'
      : 'border-[#D4E6FA] bg-[#F4F9FF] shadow-[inset_0_1px_2px_rgba(30,78,140,0.06)]';
    const globeClass = isDark ? 'text-[#DCEBFA]' : 'text-[#2F73BF]';
    const getCompactBtnClass = (active: boolean) => {
      if (isDark) {
        return active
          ? 'bg-white text-[#1E4E8C] shadow-[0_1px_3px_rgba(15,23,42,0.22)]'
          : 'text-[#EAF3FC]/85 hover:text-white hover:bg-white/10';
      }
      return active
        ? 'bg-[linear-gradient(180deg,#2F73BF_0%,#1E4E8C_100%)] text-white shadow-[0_1px_3px_rgba(30,78,140,0.28)]'
        : 'text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-white/70';
    };
    const focusOutlineClass = isDark
      ? 'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-1'
      : 'focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-1';

    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-0.5 rounded-full border p-0.5 shrink-0 ${compactContainer} ${className}`}
      >
        <Globe
          className={`w-3 h-3 ${globeClass} ml-1.5 mr-0.5 shrink-0`}
          strokeWidth={2}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={() => setLang('en')}
          aria-pressed={lang === 'en'}
          aria-label="English"
          title="English"
          lang="en"
          className={`relative px-2 py-1 rounded-full text-[11px] font-bold tracking-wide leading-none whitespace-nowrap transition-all duration-150 motion-reduce:transition-none cursor-pointer ${focusOutlineClass} before:content-[''] before:absolute before:-inset-y-2 before:inset-x-0 ${getCompactBtnClass(
            lang === 'en'
          )}`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('ne')}
          aria-pressed={lang === 'ne'}
          aria-label="नेपाली"
          title="नेपाली"
          lang="en"
          className={`relative px-2 py-1 rounded-full text-[11px] font-bold tracking-wide leading-none whitespace-nowrap transition-all duration-150 motion-reduce:transition-none cursor-pointer ${focusOutlineClass} before:content-[''] before:absolute before:-inset-y-2 before:inset-x-0 ${getCompactBtnClass(
            lang === 'ne'
          )}`}
        >
          NP
        </button>
      </div>
    );
  }

  const containerClass =
    variant === 'dark'
      ? 'inline-flex items-center rounded-lg border border-white/25 bg-white/10 p-0.5 shrink-0'
      : 'inline-flex items-center rounded-lg border border-[#E2ECF7] bg-[#F8FBFF] p-0.5 shrink-0';

  const getBtnClass = (active: boolean) => {
    if (variant === 'dark') {
      return active
        ? 'bg-white text-[#1E4E8C]'
        : 'text-[#EAF3FC]/85 hover:text-white';
    }
    return active
      ? 'bg-[#2F73BF] text-white'
      : 'text-[#5B6B7E] hover:text-[#1E4E8C]';
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`${containerClass} ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        lang="en"
        className={`px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${getBtnClass(
          lang === 'en'
        )}`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('ne')}
        aria-pressed={lang === 'ne'}
        lang="ne"
        className={`font-nepali px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${getBtnClass(
          lang === 'ne'
        )}`}
      >
        नेपाली
      </button>
    </div>
  );
}
