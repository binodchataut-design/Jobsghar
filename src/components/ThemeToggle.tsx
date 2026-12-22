import { Moon, Sun } from 'lucide-react';
import { useSiteLanguage } from '../lib/i18n';
import { useTheme } from '../lib/theme';

export function ThemeToggle({
  compact = false,
  frameless = false,
  variant = 'auto',
  className = '',
}: {
  compact?: boolean;
  frameless?: boolean;
  variant?: 'auto' | 'dark';
  className?: string;
}) {
  const { isDark, toggleTheme } = useTheme();
  const { lang } = useSiteLanguage();

  const ariaLabel = isDark
    ? lang === 'ne'
      ? 'लाइट मोडमा जानुहोस्'
      : 'Switch to light mode'
    : lang === 'ne'
      ? 'डार्क मोडमा जानुहोस्'
      : 'Switch to dark mode';

  if (compact) {
    const surfaceClass = frameless
      ? 'h-full w-7 text-primary hover:bg-primary-soft dark:text-[#FFD000] focus-visible:outline-primary'
      : variant === 'dark'
        ? 'h-7 w-7 glass-dark text-white/90 hover:text-white focus-visible:outline-white'
        : 'h-7 w-7 border border-primary-line bg-surface text-primary hover:bg-primary-soft dark:text-[#FFD000] focus-visible:outline-primary';

    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={ariaLabel}
        aria-pressed={isDark}
        title={ariaLabel}
        className={`relative inline-flex items-center justify-center rounded-full shrink-0 transition-colors duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 before:content-[''] before:absolute before:-inset-2 ${surfaceClass} ${className}`}
      >
        {isDark ? (
          <Sun className="w-3.5 h-3.5 text-[#FFD000]" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-primary" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    );
  }

  const labelText = isDark
    ? lang === 'ne'
      ? 'लाइट'
      : 'Light'
    : lang === 'ne'
      ? 'डार्क'
      : 'Dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      aria-pressed={isDark}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-primary-line bg-surface text-ink hover:bg-primary-soft text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${className}`}
    >
      {isDark ? (
        <Sun className="w-3.5 h-3.5 text-[#FFD000] shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{labelText}</span>
    </button>
  );
}
