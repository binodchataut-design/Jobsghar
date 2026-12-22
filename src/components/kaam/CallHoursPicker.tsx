import { Clock } from 'lucide-react';
import {
  CALL_HOUR_PRESETS,
  formatNepalMinutesLabel,
  isValidCallWindow,
} from '../../lib/callHours';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';

interface CallHoursPickerProps {
  fromMin: number;
  toMin: number;
  onChange: (fromMin: number, toMin: number) => void;
  lang?: 'ne' | 'en';
  disabled?: boolean;
  idPrefix?: string;
}

const STEP_MINUTES: number[] = Array.from({ length: 96 }, (_, i) => i * 15);

export function CallHoursPicker({
  fromMin,
  toMin,
  onChange,
  lang = 'ne',
  disabled = false,
  idPrefix = 'call-hours',
}: CallHoursPickerProps) {
  const isRecommended = fromMin === 480 && toMin === 1200;
  const isOffice = fromMin === 540 && toMin === 1080;
  const isCustom = !isRecommended && !isOffice;
  const valid = isValidCallWindow(fromMin, toMin);

  return (
    <div className="space-y-2.5 rounded-xl border border-primary-line bg-primary-soft p-3.5 sm:p-4">
      <div className="flex items-center gap-2.5">
        <IconPod
          size="sm"
          tone={ICON_TONE_META.deadline.tone}
          look={ICON_TONE_META.deadline.look}
          icon={Clock}
        />
        <span className="text-sm font-semibold text-ink leading-[1.45]">
          फोन उठाउने समय / Call hours
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(CALL_HOUR_PRESETS[0].fromMin, CALL_HOUR_PRESETS[0].toMin)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer disabled:opacity-55 ${
            isRecommended
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface text-primary-text border-primary-line hover:bg-primary-soft'
          }`}
        >
          बिहान ८ देखि बेलुका ८ (सिफारिस)
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(CALL_HOUR_PRESETS[1].fromMin, CALL_HOUR_PRESETS[1].toMin)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer disabled:opacity-55 ${
            isOffice
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface text-primary-text border-primary-line hover:bg-primary-soft'
          }`}
        >
          बिहान ९ देखि साँझ ६
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!isCustom) {
              onChange(420, 1140); // 7:00 AM – 7:00 PM as starting custom range
            }
          }}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer disabled:opacity-55 ${
            isCustom
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface text-primary-text border-primary-line hover:bg-primary-soft'
          }`}
        >
          आफैँ छान्नुहोस्
        </button>
      </div>

      {isCustom && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div>
            <label
              htmlFor={`${idPrefix}-from`}
              className="block text-xs font-semibold text-ink mb-1 leading-[1.4]"
            >
              सुरु हुने समय / From
            </label>
            <select
              id={`${idPrefix}-from`}
              disabled={disabled}
              value={fromMin}
              onChange={(e) => onChange(Number(e.target.value), toMin)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {STEP_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {formatNepalMinutesLabel(m, lang)} ({formatNepalMinutesLabel(m, 'en')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-to`}
              className="block text-xs font-semibold text-ink mb-1 leading-[1.4]"
            >
              अन्त्य हुने समय / To
            </label>
            <select
              id={`${idPrefix}-to`}
              disabled={disabled}
              value={toMin}
              onChange={(e) => onChange(fromMin, Number(e.target.value))}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {STEP_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {formatNepalMinutesLabel(m, lang)} ({formatNepalMinutesLabel(m, 'en')})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {!valid && (
        <p role="alert" className="text-xs font-semibold text-[var(--tone-coral-fg)] leading-[1.45]">
          सुरु हुने समय अन्त्य हुने समयभन्दा अगाडि हुनुपर्छ। / Start time must be before end time.
        </p>
      )}

      <p className="text-xs text-muted leading-[1.45]">
        यो समयबाहेक कामदारले फोन गर्न सक्दैनन्। WhatsApp सधैँ खुला रहन्छ।
      </p>
    </div>
  );
}
