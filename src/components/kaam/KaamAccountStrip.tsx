import { ArrowRight, LogIn, UserCheck, UserPlus } from 'lucide-react';
import { Link } from '../../lib/router';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';

export function KaamAccountStrip({
  hasWorkerProfile = false,
  lang,
}: {
  hasWorkerProfile?: boolean;
  lang: SiteLanguage;
}) {
  const seekerHub = SITE_COPY[lang].kaam.seekerHub;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';

  // TODO: Connect to real worker auth/profile state when worker login lands.
  return (
    <section
      data-testid="kaam-account-strip"
      className="rounded-2xl border border-primary-line bg-surface px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p className={`text-xs sm:text-sm font-medium text-muted ${neTextClass}`}>
        {hasWorkerProfile ? seekerHub.profileReadyHint : seekerHub.accountHint}
      </p>

      {hasWorkerProfile ? (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/kaam/profile"
            data-testid="kaam-my-profile-btn"
            className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
          >
            <UserCheck size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{seekerHub.myProfileBtn}</span>
            <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0">
          <Link
            to="/kaam/profile"
            data-testid="kaam-login-btn"
            className={`btn-secondary !min-h-[48px] px-4 ${neTextClass}`}
          >
            <LogIn size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{seekerHub.loginBtn}</span>
          </Link>
          <Link
            to="/kaam/profile"
            data-testid="kaam-register-btn"
            className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
          >
            <UserPlus size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{seekerHub.registerBtn}</span>
          </Link>
        </div>
      )}
    </section>
  );
}
