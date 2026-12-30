import {
  ArrowRight,
  Award,
  Banknote,
  BookOpen,
  Briefcase,
  Camera,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  Handshake,
  IdCard,
  Image as ImageIcon,
  Landmark,
  Languages,
  LayoutList,
  Phone,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CvTipItem, CvFaqItem } from '../../lib/cvGuide';
import { Link } from '../../lib/router';
import { useSiteLanguage, SITE_COPY } from '../../lib/i18n';
import { Icon } from '../ui/icon';
import { IconPod } from '../ui/icon-pod';
import { Button, buttonVariants } from '../ui/button';

// One icon per item, in the same order as the text in cvGuide.ts.
// All use the same soft blue pod, like the "Browse by sector" cards.
const WRITING_ICONS: LucideIcon[] = [
  Phone,
  FileText,
  TrendingUp,
  GraduationCap,
  LayoutList,
  Wrench,
];
const GOV_ICONS: LucideIcon[] = [
  IdCard,
  GraduationCap,
  Users,
  Briefcase,
  Camera,
  Award,
  ClipboardCheck,
];
const FAQ_ICONS: LucideIcon[] = [
  ImageIcon,
  Download,
  Landmark,
  Banknote,
  ShieldCheck,
  Languages,
];

/** The text in cvGuide.ts starts with "1. ", "2. " and so on: hide the number. */
const stripNumber = (title: string) => title.replace(/^[0-9०-९]+[.)।]\s*/, '');

function GuideHeader({
  icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <IconPod size="md" look="soft" tone="blue" icon={icon} />
        <div className="min-w-0">
          <h2 className="section-title text-navy dark:text-[#F1F5FF]">{title}</h2>
          <span aria-hidden="true" className="section-underline flex items-center gap-1 mt-1">
            <span className="h-[2.5px] w-5 rounded-full bg-primary" />
            <span className="h-[2.5px] w-1.5 rounded-full bg-accent" />
          </span>
        </div>
      </div>
      {subtitle && <p className="muted-text max-w-2xl">{subtitle}</p>}
    </div>
  );
}

/** Tap-to-open card. The answer stays in the HTML, so search engines can read it. */
function GuideItem({ icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <details className="group rounded-2xl glass-card open:border-primary/50">
      <summary className="flex items-center gap-3 min-h-[68px] p-3 sm:p-4 cursor-pointer list-none rounded-2xl [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <IconPod size="md" look="soft" tone="blue" icon={icon} />
        <h3 className="flex-1 min-w-0 font-heading text-sm sm:text-[15px] font-semibold leading-snug text-navy dark:text-[#F1F5FF]">
          {title}
        </h3>
        <Icon
          icon={ChevronDown}
          size="sm"
          className="shrink-0 text-primary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <p className="px-4 pb-4 text-sm text-muted leading-relaxed">{body}</p>
    </details>
  );
}

export function CvGuideSections({
  writingTips,
  govTips,
  faqs,
  onUseGovernment,
}: {
  writingTips: CvTipItem[];
  govTips: CvTipItem[];
  faqs: CvFaqItem[];
  onUseGovernment: () => void;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder;

  return (
    <section className="pt-5 border-t border-primary-line space-y-10 sm:space-y-12">
      {/* How to write a CV */}
      <div className="space-y-4">
        <GuideHeader
          icon={BookOpen}
          title={copy.guideTipsTitle}
          subtitle={copy.guideTipsSubtitle}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {writingTips.map((tip, i) => (
            <GuideItem
              key={tip.title}
              icon={WRITING_ICONS[i] ?? Sparkles}
              title={stripNumber(tip.title)}
              body={tip.body}
            />
          ))}
        </div>
      </div>

      {/* Government jobs: tinted panel with checklist */}
      <div className="rounded-3xl border border-primary-line bg-primary-soft p-3.5 sm:p-7 space-y-4">
        <GuideHeader icon={Landmark} title={copy.govPrepTitle} />
        <div className="flex gap-2.5 rounded-2xl bg-surface border border-primary-line p-3.5">
          <IconPod size="sm" look="soft" tone="blue" icon={ShieldCheck} />
          <p className="text-sm text-ink leading-relaxed">{copy.govPrepIntro}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {govTips.map((tip, i) => (
            <GuideItem
              key={tip.title}
              icon={GOV_ICONS[i] ?? ClipboardCheck}
              title={stripNumber(tip.title)}
              body={tip.body}
            />
          ))}
        </div>
        <Button
          type="button"
          variant="primary"
          onClick={onUseGovernment}
          className="w-full sm:w-auto min-h-[44px]"
        >
          <Icon icon={Landmark} size="sm" />
          <span>{lang === 'ne' ? 'सरकारी ढाँचा हेर्नुहोस्' : 'See government templates'}</span>
        </Button>
      </div>

      {/* FAQ */}
      <div className="space-y-4">
        <GuideHeader icon={CircleHelp} title={copy.faqTitle} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-start">
          {faqs.map((faq, i) => (
            <GuideItem
              key={faq.question}
              icon={FAQ_ICONS[i] ?? CircleHelp}
              title={faq.question}
              body={faq.answer}
            />
          ))}
        </div>
      </div>

      {/* Next step */}
      <div className="rounded-3xl glass-card p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <IconPod size="md" look="soft" tone="blue" icon={Briefcase} />
          <div className="space-y-1">
            <h2 className="font-heading text-lg sm:text-xl font-bold text-navy dark:text-[#F1F5FF]">
              {copy.bottomCtaTitle}
            </h2>
            <p className="text-sm text-muted">{copy.bottomCtaBody}</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <Link to="/jobs" className={buttonVariants({ variant: 'primary', className: 'min-h-[44px]' })}>
            <Icon icon={Briefcase} size="sm" />
            <span>{copy.browseJobsCap}</span>
            <Icon icon={ArrowRight} size="sm" />
          </Link>
          <Link to="/tenders" className={buttonVariants({ variant: 'secondary', className: 'min-h-[44px]' })}>
            <Icon icon={Handshake} size="sm" />
            <span>{lang === 'ne' ? 'व्यवसाय' : 'Business'}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
