import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

export function LanguageSwitch({
  variant = 'light',
  compact = false,
  frameless = false,
  className = '',
}: {
  variant?: 'light' | 'dark';
  compact?: boolean;
  frameless?: boolean;
  className?: string;
}) {
  const { lang, setLang, isNepaliOnly } = useSiteLanguage();
  if (isNepaliOnly) return null;
  const ariaLabel = SITE_COPY[lang].common.languageSwitchAria;

  if (compact) {
    const isDark = variant === 'dark';
    const compactContainer = frameless
      ? 'h-full'
      : isDark
        ? 'glass-dark h-7 p-[2px]'
        : 'h-7 p-[2px] border border-primary-line bg-surface';
    const getCompactBtnClass = (active: boolean) => {
      if (isDark) {
        return active
          ? 'bg-white text-[#00015E] shadow-xs'
          : 'text-white/80 hover:text-white hover:bg-white/10';
      }
      return active
        ? 'bg-primary text-on-primary shadow-xs'
        : 'text-muted hover:text-primary dark:hover:text-[#7EB6FF] hover:bg-primary-soft/80';
    };
    const focusOutlineClass = isDark
      ? 'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-1'
      : 'focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1';

    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={`inline-flex items-center gap-0.5 rounded-full shrink-0 ${compactContainer} ${className}`}
      >
        <button
          type="button"
          onClick={() => setLang('en')}
          aria-pressed={lang === 'en'}
          aria-label="Switch to English"
          title="English"
          lang="en"
          className={`relative h-full px-2 rounded-full text-[11px] font-bold tracking-wide leading-none whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none cursor-pointer ${focusOutlineClass} before:content-[''] before:absolute before:-inset-y-2.5 before:inset-x-0 ${getCompactBtnClass(
            lang === 'en'
          )}`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('ne')}
          aria-pressed={lang === 'ne'}
          aria-label="नेपालीमा हेर्नुहोस्"
          title="नेपाली"
          lang="ne"
          className={`font-nepali relative h-full px-2 rounded-full text-[11px] font-bold leading-none whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none cursor-pointer ${focusOutlineClass} before:content-[''] before:absolute before:-inset-y-2.5 before:inset-x-0 ${getCompactBtnClass(
            lang === 'ne'
          )}`}
        >
          ने
        </button>
      </div>
    );
  }

  const containerClass =
    variant === 'dark'
      ? 'glass-dark inline-flex items-center rounded-lg p-0.5 shrink-0'
      : 'inline-flex items-center rounded-lg border border-primary-line bg-white/85 dark:bg-[#121A2E]/75 p-0.5 shrink-0';

  const getBtnClass = (active: boolean) => {
    if (variant === 'dark') {
      return active
        ? 'bg-white text-[#00015E]'
        : 'text-white/80 hover:text-white';
    }
    return active
      ? 'bg-primary text-on-primary'
      : 'text-muted hover:text-primary-text';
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
