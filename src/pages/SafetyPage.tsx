import { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  Flag,
  HandCoins,
  IdCard,
  MessageCircle,
  Phone,
  Plane,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import {
  SCAM_CHECKER_ITEM_IDS,
  evaluateScamRisk,
  type ScamCheckerItemId,
} from '../lib/scamReports';
import { useSiteLanguage } from '../lib/i18n';
import { Link } from '../lib/router';
import { PageHeader } from '../components/PageHeader';
import { IconPod } from '../components/ui/icon-pod';
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';
import { buttonVariants } from '../components/ui/button';

const CHECKER_ITEMS: Record<ScamCheckerItemId, { ne: string; en: string }> = {
  asked_pay_before_start: {
    ne: 'काम सुरु गर्नुअघि नै पैसा तिर्न भनिएको छ',
    en: 'Asked to pay money before starting work',
  },
  advance_reg_training_visa_fee: {
    ne: 'दर्ता, तालिम, फारम वा भिसा शुल्क भनेर पैसा मागिएको छ',
    en: 'Asked for advance, registration, training, or visa fee',
  },
  whatsapp_telegram_only: {
    ne: 'अफिस र फोन नदिई WhatsApp वा Telegram बाट मात्र सम्पर्क गरिँदैछ',
    en: 'Contact only by WhatsApp or Telegram with no office line',
  },
  no_address_or_pan: {
    ne: 'कम्पनीको ठेगाना, PAN वा दर्ता विवरण स्पष्ट छैन',
    en: 'No clear company address or PAN / registration',
  },
  salary_too_high: {
    ne: 'कामको तुलनामा तलब असामान्य रूपमा धेरै देखाइएको छ',
    en: 'Salary promised is far too high for the work',
  },
  asked_id_bank_otp: {
    ne: 'नागरिकता, बैंक खाता वा OTP कोड पठाउन भनिएको छ',
    en: 'Asked to send ID copy, bank details, or OTP',
  },
  foreign_job_unlicensed: {
    ne: 'इजाजतपत्र बिना नै विदेश पठाउने कुरा गरिएको छ',
    en: 'Foreign job offered without a licensed agency',
  },
  pressure_today: {
    ne: 'आजै पैसा वा निर्णय पठाउन हतार गराइएको छ',
    en: 'Pressured to decide or pay immediately today',
  },
};

const ITEM_ICONS: Record<ScamCheckerItemId, LucideIcon> = {
  asked_pay_before_start: Banknote,
  advance_reg_training_visa_fee: HandCoins,
  whatsapp_telegram_only: MessageCircle,
  no_address_or_pan: Building2,
  salary_too_high: TrendingUp,
  asked_id_bank_otp: IdCard,
  foreign_job_unlicensed: Plane,
  pressure_today: Clock,
};

const STEPS: { icon: LucideIcon; ne: string; en: string }[] = [
  {
    icon: HandCoins,
    ne: 'थप पैसा, कागजात वा OTP कोड नपठाउनुहोस्।',
    en: 'Stop sending money, documents or OTP codes.',
  },
  {
    icon: ReceiptText,
    ne: 'म्यासेज, फोन नम्बर, रसिद र स्क्रिनसट सुरक्षित राख्नुहोस्।',
    en: 'Keep the messages, phone numbers, receipts and screenshots.',
  },
  {
    icon: FileWarning,
    ne: 'त्यो जागिर हामीलाई रिपोर्ट गर्नुहोस्, ताकि हामी जाँच गर्न सकौं।',
    en: 'Report the listing to us so we can check it.',
  },
  {
    icon: Phone,
    ne: 'पैसा गइसकेको छ वा धम्की आएको छ भने नेपाल प्रहरी (१००) लाई खबर गर्नुहोस्।',
    en: 'If you lost money or were threatened, call Nepal Police on 100.',
  },
];

const RISK = {
  none: {
    icon: ShieldCheck,
    tone: 'blue',
    box: 'bg-primary-soft border-primary-line',
  },
  low: {
    icon: CheckCircle2,
    tone: ICON_TONE_META.verified.tone,
    box: 'bg-[var(--tone-green-bg)]/60 border-[var(--tone-green-fg)]/30',
  },
  medium: {
    icon: AlertTriangle,
    tone: ICON_TONE_META.deadline.tone,
    box: 'bg-[var(--tone-amber-bg)] border-[var(--tone-amber-fg)]/35',
  },
  high: {
    icon: ShieldAlert,
    tone: ICON_TONE_META.urgent.tone,
    box: 'bg-[var(--tone-coral-bg)] border-[var(--tone-coral-fg)]/35',
  },
} as const;

const REPORT_PATH = '/contact?subject=Report%20scam%20job';

export function SafetyPage() {
  const { lang } = useSiteLanguage();
  const [checkedIds, setCheckedIds] = useState<Set<ScamCheckerItemId>>(() => new Set());
  const t = (ne: string, en: string) => (lang === 'ne' ? ne : en);
  const textLang = lang === 'ne' ? 'ne' : undefined;

  const toggleItem = (id: ScamCheckerItemId) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const count = checkedIds.size;
  const risk = count === 0 ? 'none' : evaluateScamRisk(count);
  const result = {
    none: {
      title: t('देख्नुभएका संकेतमा चिन्ह लगाउनुहोस्', 'Tick the signs you have seen'),
      body: t(
        'तपाईंको जोखिम यहाँ देखिनेछ। कुनै डेटा सेभ हुँदैन।',
        'Your risk level shows here. Nothing is saved.'
      ),
    },
    low: {
      title: t('कम जोखिम: सावधानी अपनाउनुहोस्', 'Low risk: stay careful'),
      body: t('जागिर पाउन कहिल्यै पैसा नतिर्नुहोस्।', 'Never pay any fee to get a job.'),
    },
    medium: {
      title: t('मध्यम जोखिम: पहिले जाँच गर्नुहोस्', 'Medium risk: check first'),
      body: t(
        'अफिसको ठेगाना र दर्ता पुष्टि नगरी आफ्नो विवरण नदिनुहोस्।',
        'Verify the employer address and registration before sharing details.'
      ),
    },
    high: {
      title: t('उच्च जोखिम: केही नपठाउनुहोस्', 'High risk: do not send anything'),
      body: t(
        'पैसा, परिचयपत्र वा OTP नपठाउनुहोस् र तुरुन्तै रिपोर्ट गर्नुहोस्।',
        'Do not send money, ID copies or OTPs. Report this listing right away.'
      ),
    },
  }[risk];

  const heading = (icon: LucideIcon, text: string) => (
    <h2
      lang={textLang}
      className="flex items-center gap-2.5 section-title text-navy dark:text-[#F1F5FF]"
    >
      <IconPod size="md" look="soft" tone="blue" icon={icon} />
      <span>{text}</span>
    </h2>
  );

  return (
    <div className="page-container py-8 sm:py-10 max-w-3xl space-y-8">
      <PageHeader
        icon={<Icon icon={ShieldCheck} size="lg" />}
        title={t('ठगीबाट बच्नुहोस्', 'Avoid job scams')}
      />

      {/* Core brand trust line */}
      <div className="rounded-2xl glass-card p-4 sm:p-5 flex items-start gap-3">
        <IconPod size="md" look="soft" tone="blue" icon={ShieldCheck} />
        <div lang={textLang} className="min-w-0 space-y-0.5">
          <p className="font-heading text-base sm:text-lg font-bold text-navy dark:text-[#F1F5FF] leading-[1.45]">
            {t('कामदारले कहिल्यै पैसा तिर्नु पर्दैन।', 'Workers never pay.')}
          </p>
          <p className="text-sm text-muted leading-relaxed">
            {t(
              'जागिरका लागि दर्ता, तालिम वा अग्रिम शुल्क नतिर्नुहोस्।',
              'Never pay a registration, training or advance fee for a job.'
            )}
          </p>
        </div>
      </div>

      {/* Interactive checklist */}
      <section className="space-y-4">
        {heading(FileWarning, t('संकेत जाँच गर्नुहोस्', 'Check the warning signs'))}

        <div lang={textLang} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SCAM_CHECKER_ITEM_IDS.map((id) => {
            const checked = checkedIds.has(id);
            return (
              <label
                key={id}
                className={`flex items-center gap-3 min-h-[68px] p-3 rounded-2xl cursor-pointer glass-card transition-colors ${
                  checked ? 'border-primary! bg-primary-soft!' : ''
                }`}
              >
                <IconPod size="sm" look="soft" tone="blue" icon={ITEM_ICONS[id]} />
                <span className="flex-1 min-w-0 text-sm font-medium text-ink leading-snug">
                  {CHECKER_ITEMS[id][lang === 'ne' ? 'ne' : 'en']}
                </span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(id)}
                  className="h-5 w-5 rounded accent-primary shrink-0"
                />
              </label>
            );
          })}
        </div>

        {/* Result */}
        <div aria-live="polite" lang={textLang} className={`rounded-2xl border p-4 ${RISK[risk].box}`}>
          <div className="flex items-start gap-3">
            <IconPod size="md" look="soft" tone={RISK[risk].tone} icon={RISK[risk].icon} />
            <div className="min-w-0 space-y-0.5">
              <h3 className="font-heading text-base font-bold text-ink leading-snug">
                {result.title}
              </h3>
              <p className="text-sm text-ink/80 leading-relaxed">{result.body}</p>
            </div>
          </div>
        </div>
      </section>

      {/* What to do */}
      <section className="rounded-3xl border border-primary-line bg-primary-soft p-3.5 sm:p-6 space-y-4">
        {heading(ShieldAlert, t('ठगी लागेमा के गर्ने', 'What to do if it looks like a scam'))}
        <ul lang={textLang} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {STEPS.map((step) => (
            <li
              key={step.en}
              className="flex items-center gap-3 rounded-2xl bg-surface border border-primary-line p-3"
            >
              <IconPod size="sm" look="soft" tone="blue" icon={step.icon} />
              <span className="min-w-0 text-sm text-ink leading-relaxed">
                {t(step.ne, step.en)}
              </span>
            </li>
          ))}
        </ul>
        <Link
          to={REPORT_PATH}
          className={buttonVariants({
            variant: 'finish',
            className: 'w-full sm:w-auto min-h-[44px]',
          })}
        >
          <Icon icon={Flag} size="sm" />
          <span lang={textLang}>{t('शंकास्पद जागिर रिपोर्ट गर्नुहोस्', 'Report a suspicious job')}</span>
        </Link>
      </section>

      {/* Foreign employment */}
      <section className="rounded-2xl glass-card p-4 sm:p-6 space-y-3">
        {heading(Plane, t('विदेश रोजगारी', 'Jobs abroad'))}
        <p lang={textLang} className="text-sm text-muted leading-relaxed">
          {t(
            'पैसा वा राहदानी दिनुअघि वैदेशिक रोजगार विभागमा एजेन्सीको इजाजतपत्र जाँच गर्नुहोस्।',
            "Before paying or handing over your passport, check the agency's licence with the Department of Foreign Employment."
          )}
        </p>
        <a
          href="https://dofe.gov.np/"
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: 'secondary',
            className: 'w-full sm:w-auto min-h-[44px]',
          })}
        >
          <Icon icon={ExternalLink} size="sm" />
          <span lang={textLang}>{t('विभागको वेबसाइट खोल्नुहोस्', 'Open the department website')}</span>
        </a>
      </section>
    </div>
  );
}

export default SafetyPage;
