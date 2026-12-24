import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, ShieldAlert, ShieldCheck } from 'lucide-react';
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

export function SafetyPage() {
  const { lang } = useSiteLanguage();
  const [checkedIds, setCheckedIds] = useState<Set<ScamCheckerItemId>>(() => new Set());

  const toggleItem = (id: ScamCheckerItemId) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const risk = evaluateScamRisk(checkedIds.size);

  return (
    <div className="page-container py-8 sm:py-10 max-w-3xl space-y-6">
      <PageHeader
        icon={<Icon icon={ShieldCheck} size="lg" />}
        iconTone={ICON_TONE_META.safety.tone}
        title="ठगीबाट बच्नुहोस् / Avoid job scams"
        subtitle={
          lang === 'ne'
            ? 'जागिरमा आवेदन दिनुअघि तलका संकेतहरू जाँच गर्नुहोस्।'
            : 'Check these warning signs before paying or sharing personal details.'
        }
      />

      {/* Core brand trust line */}
      <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p lang="ne" className="font-heading text-base font-bold text-primary-text leading-[1.45]">
            कामदारले कहिल्यै पैसा तिर्नु पर्दैन।
          </p>
          <p className="text-xs sm:text-sm text-muted">
            Workers never pay. Never pay registration, training, or advance fees for a job.
          </p>
        </div>
        <Link
          to="/contact?subject=Report%20scam%20job"
          className={buttonVariants({
            variant: 'finish',
            size: 'compact',
            className: 'shrink-0 w-full sm:w-auto',
          })}
        >
          <Icon icon={Flag} size="sm" />
          <span>
            <span lang="ne">रिपोर्ट गर्नुहोस्</span> / Report
          </span>
        </Link>
      </div>

      {/* Interactive Checklist */}
      <section className="ui-card p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text leading-[1.45]">
            <IconPod
              size="sm"
              tone={ICON_TONE_META.safety.tone}
              look={ICON_TONE_META.safety.look}
              icon={ShieldCheck}
            />
            <span>
              <span lang="ne">संकेत जाँच गर्नुहोस्</span> · Check warning signs
            </span>
          </h2>
          <p lang="ne" className="text-xs sm:text-sm text-muted leading-[1.5]">
            तपाईंले देख्नुभएका बुँदाहरूमा चिन्ह लगाउनुहोस् (कुनै डेटा सेभ हुँदैन):
          </p>
        </div>

        <div className="space-y-2">
          {SCAM_CHECKER_ITEM_IDS.map((id) => {
            const item = CHECKER_ITEMS[id];
            const checked = checkedIds.has(id);
            return (
              <label
                key={id}
                className={`flex items-start gap-3 min-h-[44px] px-3.5 py-3 rounded-xl border cursor-pointer transition-colors ${
                  checked
                    ? 'bg-primary-soft border-primary text-primary-text'
                    : 'bg-surface border-primary-line hover:bg-primary-soft text-ink'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(id)}
                  className="mt-0.5 h-5 w-5 rounded accent-primary shrink-0"
                />
                <span className="min-w-0 space-y-0.5">
                  <span lang="ne" className="block text-sm font-semibold leading-[1.45]">
                    {item.ne}
                  </span>
                  <span className="block text-xs text-muted">{item.en}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Risk Assessment Result */}
      <section
        aria-live="polite"
        className={`rounded-2xl border p-5 space-y-2.5 ${
          risk === 'high'
            ? 'bg-[var(--tone-coral-bg)] border-[var(--tone-coral-fg)]/35 text-ink'
            : risk === 'medium'
              ? 'bg-[var(--tone-amber-bg)] border-[var(--tone-amber-fg)]/35 text-ink'
              : 'bg-[var(--tone-green-bg)]/60 border-[var(--tone-green-fg)]/30 text-ink'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {risk === 'high' ? (
            <IconPod
              size="sm"
              tone={ICON_TONE_META.urgent.tone}
              look={ICON_TONE_META.urgent.look}
              icon={ShieldAlert}
            />
          ) : risk === 'medium' ? (
            <IconPod
              size="sm"
              tone={ICON_TONE_META.deadline.tone}
              look={ICON_TONE_META.deadline.look}
              icon={AlertTriangle}
            />
          ) : (
            <IconPod
              size="sm"
              tone={ICON_TONE_META.verified.tone}
              look={ICON_TONE_META.verified.look}
              icon={CheckCircle2}
            />
          )}
          <h3
            lang="ne"
            className={`font-heading text-base sm:text-lg font-bold leading-[1.4] ${
              risk === 'high'
                ? 'text-[var(--tone-coral-fg)]'
                : risk === 'medium'
                  ? 'text-[var(--tone-amber-fg)]'
                  : 'text-[var(--tone-green-fg)]'
            }`}
          >
            {risk === 'high'
              ? 'उच्च जोखिम (High risk) — पैसा वा कागजात नपठाउनुहोस्'
              : risk === 'medium'
                ? 'मध्यम जोखिम (Medium risk) — पहिले प्रमाणित गर्नुहोस्'
                : 'कम जोखिम (Low risk) — सामान्य सावधानी अपनाउनुहोस्'}
          </h3>
        </div>
        <p lang="ne" className="text-sm leading-[1.6]">
          {risk === 'high'
            ? '२ वा सोभन्दा बढी शंकास्पद संकेत भेटिए। पैसा, बैंक विवरण वा OTP नपठाउनुहोस् र तुरुन्तै रिपोर्ट गर्नुहोस्।'
            : risk === 'medium'
              ? '१ शंकास्पद संकेत भेटियो। अफिसको ठेगाना, PAN वा संस्थाको आधिकारिक वेबसाइट पुष्टि नगरी अघि नबढ्नुहोस्।'
              : 'अहिले स्पष्ट जोखिम देखिएन, तर कामदारले कहिल्यै पैसा तिर्नु पर्दैन भन्ने कुरा सधैं याद राख्नुहोस्।'}
        </p>
        <p className="text-xs opacity-90 leading-[1.5]">
          {risk === 'high'
            ? 'High risk: Do not send money, ID copies, or OTPs. Report this listing right away.'
            : risk === 'medium'
              ? 'Medium risk: Verify the employer address and registration before sharing details.'
              : 'Low risk: Stay careful and never pay any fee to get a job.'}
        </p>
      </section>

      {/* Foreign employment guidance (no invented legal claims or URLs) */}
      <section className="rounded-2xl border border-primary-line bg-surface p-5 space-y-2">
        <p lang="ne" className="text-sm font-semibold text-primary-text leading-[1.5]">
          विदेश रोजगारीको लागि सरकारी विभागमा एजेन्सीको इजाजतपत्र जाँच गर्नुहोस्।
        </p>
        <p className="text-xs sm:text-sm text-muted leading-[1.5]">
          Verify the foreign-employment agency&apos;s licence with the government department before
          paying or submitting your passport.
        </p>
        <div className="pt-2">
          <Link
            to="/contact?subject=Report%20scam%20job"
            className={buttonVariants({
              variant: 'secondary',
              size: 'full',
              className:
                'whitespace-normal! h-auto min-h-[44px] py-2.5 text-center leading-[1.45]',
            })}
          >
            <Icon icon={Flag} size="sm" tone="rose" className="shrink-0" />
            <span className="min-w-0">
              <span lang="ne">शंकास्पद जागिर रिपोर्ट गर्नुहोस्</span> / Report a suspicious job
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}

export default SafetyPage;
