import { useMemo } from 'react';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { Link, useRouter } from '../lib/router';
import { useSiteLanguage, SITE_COPY } from '../lib/i18n';
import type { KaamAccountRole, KaamLoginResponse } from '../lib/kaamAuth';
import { KaamHero } from '../components/kaam/KaamHero';
import { KaamAuthPanel, type KaamAuthTab } from '../components/kaam/auth/KaamAuthPanel';
import { ToneIcon } from '../components/kaam/ToneIcon';
import { Icon } from '../components/ui/icon';

export function KaamAuthPage() {
  const { lang } = useSiteLanguage();
  const { search, navigate } = useRouter();
  const common = SITE_COPY[lang].common;
  const navCopy = SITE_COPY[lang].nav;

  const queryParams = useMemo(() => new URLSearchParams(search || ''), [search]);
  const initialTab: KaamAuthTab =
    queryParams.get('tab') === 'signup'
      ? 'signup'
      : queryParams.get('tab') === 'reset'
        ? 'reset'
        : 'signin';
  const defaultRole: KaamAccountRole =
    queryParams.get('role') === 'employer' ? 'employer' : 'employee';
  const nextParam = queryParams.get('next') || '';

  const handleSuccess = (res: KaamLoginResponse) => {
    if (nextParam && nextParam.startsWith('/kaam')) {
      navigate(nextParam);
      return;
    }
    navigate(res.role === 'employer' ? '/kaam/employer/jobs' : '/kaam/profile');
  };

  return (
    <div className="page-container py-6 sm:py-9 space-y-6 overflow-x-clip">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text">
          {common.home}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/kaam" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text">
          {navCopy.kaam}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <span className="font-semibold text-primary-text">
          {lang === 'ne' ? 'मोबाइल र PIN खाता' : 'Mobile & PIN Account'}
        </span>
      </nav>

      <div className="max-w-xl mx-auto space-y-5">
        <KaamHero
          compact
          variant={defaultRole === 'employer' ? 'employer' : 'seeker'}
          eyebrow={lang === 'ne' ? 'निःशुल्क SMS + ६ अंकको PIN' : 'Free SMS + 6-Digit PIN'}
          titleNe={lang === 'ne' ? 'JobsGhar काम खाता' : 'JobsGhar Kaam Account'}
          subtitle={
            lang === 'ne'
              ? 'Google वा इमेल बिना नै १ स्थानीय SMS बाट मोबाइल नम्बर प्रमाणित गरी खाता खोल्नुहोस्।'
              : 'Verify your Nepal mobile number with 1 local SMS and a 6-digit PIN — no email or Google account required.'
          }
        />

        <div className="glass-card rounded-2xl border border-primary-line p-5 sm:p-6">
          <KaamAuthPanel
            initialTab={initialTab}
            defaultRole={defaultRole}
            onSuccess={handleSuccess}
          />
        </div>

        <p className="flex items-center justify-center gap-2 text-xs sm:text-sm text-muted text-center">
          <ToneIcon tone="green" size="xs" icon={ShieldCheck} />
          <span>
            {lang === 'ne'
              ? 'तपाईंको SIM नम्बर PIN रिसेट गर्न सुरक्षित रहन्छ। कृपया सक्रिय राख्नुहोस्।'
              : 'Keep your registered SIM active — you can reset a forgotten PIN via SMS anytime.'}
          </span>
        </p>
      </div>
    </div>
  );
}
