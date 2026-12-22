import { Eye, EyeOff, Lock, Phone } from 'lucide-react';
import { isLikelyNepalMobile } from '../../../lib/phone';
import { SITE_COPY, type SiteLanguage } from '../../../lib/i18n';
import { CallHoursPicker } from '../CallHoursPicker';
import { ContactModePicker } from '../ContactModePicker';
import type { FieldErrorKey, PhoneMode } from './postFieldTypes';
import { IconPod } from '../../ui/icon-pod';
import { ICON_TONE_META } from '../../../lib/iconTones';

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
  password: string;
  setPassword: (val: string) => void;
  confirmPassword: string;
  setConfirmPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (updater: (prev: boolean) => boolean) => void;
  passwordError: string;
  clearPasswordError: () => void;
  confirmPasswordError: string;
  clearConfirmPasswordError: () => void;
  alreadyRegisteredMode: boolean;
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
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  passwordError,
  clearPasswordError,
  confirmPasswordError,
  clearConfirmPasswordError,
  alreadyRegisteredMode,
  fieldErrors,
  clearFieldError,
}: PostStepContactProps) {
  const copy = SITE_COPY[lang].postFieldJob;
  const employerCopy = SITE_COPY[lang].kaam.employer;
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
          <Lock size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{copy.phonePrivacyNoteNe}</span>
        </p>
      </div>

      {/* Password block ONLY for signed-out new employers */}
      {!isSignedIn && (
        <div className="pt-3 border-t border-primary-line space-y-3">
          <div className="space-y-0.5">
            <h3 className="font-heading text-base font-bold text-primary-text leading-[1.4]">
              {alreadyRegisteredMode
                ? 'यो नम्बर दर्ता भइसकेको छ — आफ्नो पासवर्ड हाल्नुहोस्'
                : 'पासवर्ड राख्नुहोस्'}
            </h3>
            <p className="text-xs sm:text-sm text-muted leading-[1.5]">
              यो पासवर्डले पछि तपाईंले आफ्नो जागिर बन्द वा सम्पादन गर्न सक्नुहुन्छ।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="post-field-password"
                className="block text-[15px] font-semibold text-ink leading-[1.45]"
              >
                {alreadyRegisteredMode ? 'तपाईंको पासवर्ड' : employerCopy.passwordNe}
                <span className="text-rose-600 ml-0.5">*</span>
              </label>
              <div className="relative">
                <input
                  id="post-field-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearPasswordError();
                  }}
                  className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-primary-soft focus:bg-surface border border-primary-line focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? employerCopy.hidePasswordAria
                      : employerCopy.showPasswordAria
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-12 h-12 inline-flex items-center justify-center rounded-lg text-muted hover:text-primary-text cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordError && (
                <p role="alert" className="text-xs font-semibold text-[var(--tone-coral-fg)] leading-[1.45]">
                  {passwordError}
                </p>
              )}
            </div>

            {!alreadyRegisteredMode && (
              <div className="space-y-1.5">
                <label
                  htmlFor="post-field-confirm-password"
                  className="block text-[15px] font-semibold text-ink leading-[1.45]"
                >
                  {employerCopy.confirmPasswordNe}
                  <span className="text-[var(--tone-coral-fg)] ml-0.5">*</span>
                </label>
                <input
                  id="post-field-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearConfirmPasswordError();
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft focus:bg-surface border border-primary-line focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                />
                {confirmPasswordError && (
                  <p role="alert" className="text-xs font-semibold text-[var(--tone-coral-fg)] leading-[1.45]">
                    {confirmPasswordError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <p className="text-xs text-muted leading-[1.45]">{copy.termsNoteNe}</p>
    </div>
  );
}
