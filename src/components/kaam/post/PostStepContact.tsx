import { Lock, Phone, ShieldCheck } from 'lucide-react';
import { isLikelyNepalMobile } from '../../../lib/phone';
import { SITE_COPY, type SiteLanguage } from '../../../lib/i18n';
import { CallHoursPicker } from '../CallHoursPicker';
import { ContactModePicker } from '../ContactModePicker';
import type { FieldErrorKey, PhoneMode } from './postFieldTypes';
import { IconPod } from '../../ui/icon-pod';
import { Icon } from '../../ui/icon';
import { ICON_TONE_META } from '../../../lib/iconTones';
import { Button } from '../../ui/button';

export interface PostStepContactProps {
  lang: SiteLanguage;
  isSignedIn: boolean;
  businessPhoneDisplay: string;
  phoneMode: PhoneMode;
  setPhoneMode: (mode: PhoneMode) => void;
  otherPhone: string;
  setOtherPhone: (val: string) => void;
  contactCall: boolean;
  contactWhatsapp: boolean;
  acceptInterest: boolean;
  onChangeContactFlags: (next: {
    contactCall: boolean;
    contactWhatsapp: boolean;
    acceptInterest: boolean;
  }) => void;
  callFromMin: number;
  callToMin: number;
  onChangeCallHours: (fromMin: number, toMin: number) => void;
  onOpenSignIn?: () => void;
  fieldErrors: Partial<Record<FieldErrorKey, string>>;
  clearFieldError: (key: FieldErrorKey) => void;
}

export function PostStepContact({
  lang,
  isSignedIn,
  businessPhoneDisplay,
  phoneMode,
  setPhoneMode,
  otherPhone,
  setOtherPhone,
  contactCall,
  contactWhatsapp,
  acceptInterest,
  onChangeContactFlags,
  callFromMin,
  callToMin,
  onChangeCallHours,
  onOpenSignIn,
  fieldErrors,
  clearFieldError,
}: PostStepContactProps) {
  const copy = SITE_COPY[lang].postFieldJob;
  const common = SITE_COPY[lang].common;

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.4]">
        ३. सम्पर्क र प्रकाशन · Contact &amp; Publish
      </h2>

      {/* Contact Mode Radio Cards */}
      <ContactModePicker
        contactCall={contactCall}
        contactWhatsapp={contactWhatsapp}
        acceptInterest={acceptInterest}
        lang={lang === 'en' ? 'en' : 'np'}
        onChange={onChangeContactFlags}
      />

      {/* Call Hours (only when Call channel is on) */}
      {contactCall && (
        <CallHoursPicker
          idPrefix="post-call-hours"
          fromMin={callFromMin}
          toMin={callToMin}
          lang={lang === 'ne' ? 'ne' : 'en'}
          onChange={onChangeCallHours}
        />
      )}

      {/* Phone Number for this job */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <IconPod
            size="sm"
            tone={ICON_TONE_META.call.tone}
            look={ICON_TONE_META.call.look}
            icon={Phone}
          />
          <span className="text-[15px] font-semibold text-ink leading-[1.45]">
            {copy.phoneForJobNe}
            <span className="text-[var(--tone-coral-fg)] ml-0.5">*</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            aria-pressed={phoneMode === 'business'}
            onClick={() => {
              setPhoneMode('business');
              clearFieldError('otherPhone');
            }}
            className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
              phoneMode === 'business'
                ? 'bg-primary-dark border-primary-dark text-white'
                : 'bg-surface border-primary-line text-ink hover:border-primary'
            }`}
          >
            <span className="block text-sm font-semibold leading-[1.4]">
              {copy.useBusinessPhoneNe}
            </span>
            <span
              className={`block text-xs font-medium tabular-nums ${
                phoneMode === 'business' ? 'text-white/85' : 'text-muted'
              }`}
            >
              {businessPhoneDisplay || '—'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={phoneMode === 'other'}
            onClick={() => {
              setPhoneMode('other');
              clearFieldError('otherPhone');
            }}
            className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
              phoneMode === 'other'
                ? 'bg-primary-dark border-primary-dark text-white'
                : 'bg-surface border-primary-line text-ink hover:border-primary'
            }`}
          >
            <span className="block text-sm font-semibold leading-[1.4]">
              {copy.useOtherPhoneNe}
            </span>
          </button>
        </div>

        {phoneMode === 'other' && (
          <div className="space-y-1.5">
            <input
              id="field-other-phone"
              type="tel"
              maxLength={20}
              value={otherPhone}
              aria-invalid={Boolean(fieldErrors.otherPhone)}
              onChange={(e) => {
                setOtherPhone(e.target.value);
                clearFieldError('otherPhone');
              }}
              placeholder={copy.otherPhonePlaceholder}
              className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-primary-soft focus:bg-surface border text-sm font-medium tabular-nums focus:outline-none ${
                fieldErrors.otherPhone
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-primary-line focus:border-primary'
              }`}
            />
            {!fieldErrors.otherPhone &&
              otherPhone.trim().length > 0 &&
              !isLikelyNepalMobile(otherPhone) && (
                <p className="text-xs text-[var(--tone-amber-fg)] leading-[1.45]">
                  {common.nepalMobileSoftHint}
                </p>
              )}
          </div>
        )}

        {fieldErrors.otherPhone && (
          <p role="alert" className="text-xs text-[var(--tone-coral-fg)] leading-[1.45]">
            {fieldErrors.otherPhone}
          </p>
        )}

        <p className="flex items-start gap-1.5 text-xs text-primary-text leading-[1.45]">
          <Icon icon={Lock} size="xs" tone="blue" className="mt-0.5" />
          <span>{copy.phonePrivacyNoteNe}</span>
        </p>
      </div>

      {/* Reverse SMS + 6-digit PIN verification note for signed-out employers */}
      {!isSignedIn && (
        <div className="pt-3 border-t border-primary-line">
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <IconPod
                size="sm"
                tone={ICON_TONE_META.verified.tone}
                look={ICON_TONE_META.verified.look}
                icon={ShieldCheck}
                className="mt-0.5"
              />
              <div className="space-y-1 min-w-0">
                <h3 className="font-heading text-sm sm:text-base font-bold text-primary-text leading-[1.4]">
                  {lang === 'ne'
                    ? '१ स्थानीय SMS बाट मोबाइल प्रमाणित र ६ अंकको PIN'
                    : 'Verify mobile via 1 local SMS & set 6-digit PIN'}
                </h3>
                <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                  {lang === 'ne'
                    ? '"जागिर पोस्ट गर्नुहोस्" थिच्दा पपअपमा १ स्थानीय SMS बाट तपाईंको नम्बर प्रमाणित हुन्छ र पछि काम व्यवस्थापन गर्न ६ अंकको PIN सेट गर्न सकिन्छ।'
                    : 'Clicking "Post Job" opens quick verification: send 1 local SMS to confirm your number and set a 6-digit PIN for managing your jobs later.'}
                </p>
              </div>
            </div>
            {onOpenSignIn && (
              <div className="pt-1">
                <Button
                  type="button"
                  variant="link"
                  onClick={onOpenSignIn}
                  className="text-xs sm:text-sm"
                >
                  {lang === 'ne'
                    ? 'पहिले नै Kaam खाता छ? ६ अंकको PIN ले साइन इन गर्नुहोस्'
                    : 'Already have a Kaam account? Sign in with your 6-digit PIN'}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <p className="text-xs text-muted leading-[1.45]">{copy.termsNoteNe}</p>
    </div>
  );
}
