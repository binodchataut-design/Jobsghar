import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, Phone, MapPin, Clock, User, HandHeart } from 'lucide-react';
import { NEPAL_DISTRICTS, type JobInterestBestTime } from '../../types/portal';
import { validateInterestInput } from '../../lib/interestHelpers';
import { NepaliTypingPreview, NepaliTypingToggle } from '../NepaliTypingToggle';
import { useNepaliTyping } from '../../lib/nepaliTyping';
import type { SavedWorkerInterestProfile } from '../../lib/jobInterests';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';

interface InterestBottomSheetProps {
  open: boolean;
  jobTitle: string;
  initialProfile: SavedWorkerInterestProfile | null;
  submitting: boolean;
  errorMsg: string;
  lang?: 'np' | 'en';
  onClose: () => void;
  onSubmit: (data: SavedWorkerInterestProfile & { consent: boolean }) => void;
}

const BEST_TIME_OPTIONS: Array<{
  value: JobInterestBestTime;
  labelNp: string;
  labelEn: string;
}> = [
  { value: 'any', labelNp: 'कुनै पनि समय', labelEn: 'Anytime' },
  { value: 'morning', labelNp: 'बिहान', labelEn: 'Morning' },
  { value: 'day', labelNp: 'दिउँसो', labelEn: 'Day' },
  { value: 'evening', labelNp: 'बेलुका', labelEn: 'Evening' },
];

export function InterestBottomSheet({
  open,
  jobTitle,
  initialProfile,
  submitting,
  errorMsg,
  lang = 'np',
  onClose,
  onSubmit,
}: InterestBottomSheetProps) {
  const [name, setName] = useState(initialProfile?.name || '');
  const [phone, setPhone] = useState(initialProfile?.phone || '');
  const [district, setDistrict] = useState(initialProfile?.district || 'Kathmandu');
  const [bestTime, setBestTime] = useState<JobInterestBestTime>(
    initialProfile?.bestTime || 'any'
  );
  const [consent, setConsent] = useState(false);
  const [localError, setLocalError] = useState('');
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  useEffect(() => {
    if (!open) return;
    setName(initialProfile?.name || '');
    setPhone(initialProfile?.phone || '');
    setDistrict(initialProfile?.district || 'Kathmandu');
    setBestTime(initialProfile?.bestTime || 'any');
    setConsent(false);
    setLocalError('');
  }, [open, initialProfile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateInterestInput({
      name,
      phone,
      district,
      bestTime,
      consent,
    });
    if (!res.ok) {
      if (res.errorKey === 'name') {
        setLocalError(
          lang === 'en'
            ? 'Please enter your first name (2–40 characters).'
            : 'कृपया आफ्नो नाम लेख्नुहोस् (२–४० अक्षर)।'
        );
      } else if (res.errorKey === 'phone') {
        setLocalError(
          lang === 'en'
            ? 'Enter a valid 10-digit Nepal mobile number (96/97/98).'
            : 'मान्य १० अंकको नेपाल मोबाइल नम्बर (९६/९७/९८) हाल्नुहोस्।'
        );
      } else if (res.errorKey === 'district') {
        setLocalError(
          lang === 'en' ? 'Please select your district.' : 'कृपया जिल्ला छान्नुहोस्।'
        );
      } else if (res.errorKey === 'consent') {
        setLocalError(
          lang === 'en'
            ? 'Please tick the consent box to continue.'
            : 'अगाडि बढ्न सहमति बक्समा चिन्ह लगाउनुहोस्।'
        );
      }
      return;
    }
    setLocalError('');
    onSubmit({
      name: res.data.name,
      phone: res.data.phone,
      district: res.data.district,
      bestTime: res.data.bestTime,
      consent: true,
    });
  };

  const displayError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0F1A]/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interest-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl glass-modal max-h-[92dvh] overflow-y-auto p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <IconPod
              size="sm"
              tone={ICON_TONE_META.interested.tone}
              look={ICON_TONE_META.interested.look}
              icon={HandHeart}
              className="mt-0.5"
            />
            <div className="min-w-0">
              <h2
                id="interest-sheet-title"
                className="text-base sm:text-lg font-bold text-ink leading-[1.4]"
              >
                {lang === 'en' ? "I'm interested" : 'म इच्छुक छु'}
              </h2>
              <p className="text-xs text-muted truncate mt-0.5">{jobTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'बन्द गर्नुहोस्'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:bg-primary-soft hover:text-primary-text"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="interest-name"
                className="text-xs sm:text-sm font-semibold text-ink flex items-center gap-1.5"
              >
                <User size={15} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
                <span>{lang === 'en' ? 'First name' : 'तपाईंको नाम'} *</span>
              </label>
            </div>
            <input
              id="interest-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder={lang === 'en' ? 'e.g. Ramesh' : 'जस्तै: रमेश'}
              className="w-full min-h-[44px] rounded-xl border border-primary-line px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
            <div className="mt-1.5 space-y-1.5">
              <NepaliTypingToggle
                enabled={nepaliTypingEnabled}
                onToggle={toggleNepaliTyping}
              />
              {nepaliTypingEnabled && (
                <NepaliTypingPreview
                  preview={getNepaliPreview(name)}
                  onApply={(converted) => setName(converted.slice(0, 40))}
                />
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="interest-phone"
              className="block text-xs sm:text-sm font-semibold text-ink mb-1 flex items-center gap-1.5"
            >
              <Phone size={15} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
              <span>{lang === 'en' ? 'Mobile number' : 'मोबाइल नम्बर'} *</span>
            </label>
            <input
              id="interest-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
              placeholder="98XXXXXXXX"
              className="w-full min-h-[44px] rounded-xl border border-primary-line px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              required
            />
          </div>

          <div>
            <label
              htmlFor="interest-district"
              className="block text-xs sm:text-sm font-semibold text-ink mb-1 flex items-center gap-1.5"
            >
              <MapPin size={15} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
              <span>{lang === 'en' ? 'District' : 'जिल्ला'} *</span>
            </label>
            <select
              id="interest-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-primary-line bg-surface px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs sm:text-sm font-semibold text-ink mb-1.5 flex items-center gap-1.5">
              <Clock size={15} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
              <span>{lang === 'en' ? 'Best time to call' : 'फोन गर्ने उपयुक्त समय'}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {BEST_TIME_OPTIONS.map((opt) => {
                const active = bestTime === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBestTime(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'border-primary bg-primary-soft text-primary-text font-semibold'
                        : 'border-primary-line bg-surface text-ink hover:bg-primary-soft'
                    }`}
                  >
                    {lang === 'en' ? opt.labelEn : opt.labelNp}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-primary-line bg-primary-soft p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            />
            <span className="text-xs text-ink leading-[1.5]">
              {lang === 'en'
                ? 'Only the verified business offering this job will see my name and number. I can withdraw my interest anytime.'
                : 'मेरो नाम र नम्बर यो जागिर दिने प्रमाणित व्यवसायले मात्र देख्नेछ। म जुनसुकै बेला रुचि फिर्ता लिन सक्छु।'}
            </span>
          </label>

          {displayError && (
            <p className="rounded-xl bg-[var(--tone-coral-bg)] border border-[var(--tone-coral-fg)]/35 px-3 py-2 text-xs text-[var(--tone-coral-fg)] leading-[1.45]">
              {displayError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold transition-colors disabled:opacity-60"
          >
            <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>
              {submitting
                ? lang === 'en'
                  ? 'Sending...'
                  : 'पठाउँदैछ...'
                : lang === 'en'
                  ? 'Send my interest'
                  : 'रुचि पठाउनुहोस्'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
