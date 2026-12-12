import { ArrowLeft, ArrowRight, ChevronRight, ShieldCheck, Users } from 'lucide-react';
import { Link } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { PageHeader } from '../components/PageHeader';

export function KaamWorkersPage() {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam.workersPage;
  const navCopy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;

  return (
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]"
      >
        <Link to="/" className="hover:text-[#0F766E] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam" className="hover:text-[#0F766E] transition-colors">
          {navCopy.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-[#0F766E]">{copy.eyebrow}</span>
      </nav>

      <div className="max-w-3xl mx-auto space-y-6">
        <PageHeader
          icon={<Users className="w-6 h-6 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />}
          tagline={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
        />

        <div className="ui-card p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-[#F0FDF9] border border-[#0F766E]/25 p-4 text-sm sm:text-base text-[#1F2A37]">
            <ShieldCheck
              className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
            <div className="space-y-2 leading-[1.6]">
              <p>{copy.body1}</p>
              <p className="text-[#5B6B7E]">{copy.body2}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
            <Link
              to="/kaam/employer"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-colors"
            >
              <span>{copy.verifyBusinessCta}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/kaam/post"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#D4E6FA] text-[#1E4E8C] text-sm font-semibold transition-colors"
            >
              <span>{copy.cta}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/kaam"
              className="btn-secondary min-h-[48px] justify-center"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{copy.backToKaam}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
