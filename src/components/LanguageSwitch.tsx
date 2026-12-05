import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

export function LanguageSwitch({
  variant = 'light',
  className = '',
}: {
  variant?: 'light' | 'dark';
  className?: string;
}) {
  const { lang, setLang } = useSiteLanguage();
  const ariaLabel = SITE_COPY[lang].common.languageSwitchAria;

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
