import { Phone, UserCheck, MessageSquare } from 'lucide-react';
import {
  contactModeToFlags,
  flagsToContactMode,
  type ContactChannelFlags,
} from '../../lib/interestHelpers';
import type { ContactModePreset } from '../../types/portal';

interface ContactModePickerProps {
  contactCall: boolean;
  contactWhatsapp: boolean;
  acceptInterest: boolean;
  onChange: (next: ContactChannelFlags) => void;
  disabled?: boolean;
  lang?: 'np' | 'en';
}

const OPTIONS: Array<{
  id: ContactModePreset;
  titleNp: string;
  titleEn: string;
  descNp: string;
  descEn: string;
  icon: 'all' | 'interest_only' | 'direct_only';
}> = [
  {
    id: 'all',
    titleNp: 'फोन, WhatsApp र इच्छुक सबै',
    titleEn: 'Call, WhatsApp & Interested',
    descNp: 'कामदारले फोन, WhatsApp वा "म इच्छुक छु" बाट सम्पर्क गर्न सक्छन्।',
    descEn: 'Workers can call, WhatsApp, or tap "I\'m interested".',
    icon: 'all',
  },
  {
    id: 'interest_only',
    titleNp: 'इच्छुक मात्र (मेरो नम्बर नदेखाउने)',
    titleEn: 'Interested only (hide my number)',
    descNp: 'कामदारलाई तपाईंको नम्बर देखिँदैन। इच्छुक कामदारको सूचीबाट आफैँ फोन गर्नुहोस्।',
    descEn: 'Your number stays hidden; call interested workers from your list.',
    icon: 'interest_only',
  },
  {
    id: 'direct_only',
    titleNp: 'फोन/WhatsApp मात्र',
    titleEn: 'Call / WhatsApp only',
    descNp: '"म इच्छुक छु" बटन बन्द रहन्छ; कामदारले फोन वा WhatsApp मात्र गर्छन्।',
    descEn: 'Turns off "I\'m interested"; workers contact by Call or WhatsApp.',
    icon: 'direct_only',
  },
];

export function ContactModePicker({
  contactCall,
  contactWhatsapp,
  acceptInterest,
  onChange,
  disabled = false,
  lang = 'np',
}: ContactModePickerProps) {
  const activePreset = flagsToContactMode({
    contactCall,
    contactWhatsapp,
    acceptInterest,
  });

  const handleSelect = (preset: ContactModePreset) => {
    if (disabled) return;
    onChange(contactModeToFlags(preset, { contactCall, contactWhatsapp }));
  };

  return (
    <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 sm:p-4">
      <div className="mb-2.5">
        <p className="text-sm font-bold text-ink">
          {lang === 'en' ? 'How workers can contact you' : 'कामदारले कसरी सम्पर्क गर्ने?'}
        </p>
        <p className="text-xs text-muted mt-0.5">
          {lang === 'en'
            ? 'You can change this anytime without re-review.'
            : 'यो सेटिङ पछि जुनसुकै बेला बदल्न सकिन्छ।'}
        </p>
      </div>

      <div className="grid gap-2" role="radiogroup" aria-label={lang === 'en' ? 'Contact mode' : 'सम्पर्क तरिका'}>
        {OPTIONS.map((opt) => {
          const selected = activePreset === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => handleSelect(opt.id)}
              className={`min-h-[44px] w-full text-left rounded-xl border px-3.5 py-2.5 transition-colors flex items-start gap-3 ${
                selected
                  ? 'border-primary bg-primary-soft text-ink'
                  : 'border-primary-line bg-surface text-ink hover:bg-primary-soft/60'
              } disabled:opacity-60`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  selected ? 'border-primary bg-primary text-white' : 'border-primary-line bg-surface'
                }`}
              >
                {selected && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {opt.icon === 'all' && <Phone size={15} strokeWidth={1.75} className="text-[var(--tone-blue-fg)] shrink-0" aria-hidden="true" />}
                  {opt.icon === 'interest_only' && <UserCheck size={15} strokeWidth={1.75} className="text-[var(--tone-rose-fg)] shrink-0" aria-hidden="true" />}
                  {opt.icon === 'direct_only' && <MessageSquare size={15} strokeWidth={1.75} className="text-[var(--tone-green-fg)] shrink-0" aria-hidden="true" />}
                  <span>{lang === 'en' ? opt.titleEn : opt.titleNp}</span>
                </span>
                <span className="block text-xs text-muted mt-0.5 leading-relaxed">
                  {lang === 'en' ? opt.descEn : opt.descNp}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
