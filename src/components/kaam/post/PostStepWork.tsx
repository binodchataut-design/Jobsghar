import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Search,
} from 'lucide-react';
import { NEPAL_DISTRICTS } from '../../../types/portal';
import { adToBs, fromNepaliDigits } from '../../../lib/bsDate';
import {
  SITE_COPY,
  toLocalizedDigits,
  translateLocation,
  type SiteLanguage,
} from '../../../lib/i18n';
import {
  NepaliTypingPreview,
  NepaliTypingToggle,
} from '../../NepaliTypingToggle';
import {
  BENEFIT_KEYS,
  EXPERIENCE_KEYS,
  MORE_WORK_TYPE_KEYS,
  PAY_UNIT_KEYS,
  SHIFT_KEYS,
  TOP_WORK_TYPE_KEYS,
  WORK_TYPE_META,
  type BenefitKey,
  type ExperienceKey,
  type FieldErrorKey,
  type PayUnitKey,
  type ShiftKey,
  type WorkTypeKey,
} from './postFieldTypes';

function StepFieldLabel({
  text,
  required,
  htmlFor,
}: {
  text: string;
  required?: boolean;
  htmlFor?: string;
}) {
  const inner = (
    <span className="text-[15px] font-semibold text-[#1F2A37] leading-[1.45] tracking-normal">
      {text}
      {required && <span className="text-rose-600 ml-0.5">*</span>}
    </span>
  );
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="block cursor-pointer">
        {inner}
      </label>
    );
  }
  return <div>{inner}</div>;
}

export interface PostStepWorkProps {
  todayAd: string;
  lang: SiteLanguage;
  nepaliTypingEnabled: boolean;
  onToggleNepaliTyping: () => void;
  getNepaliPreview: (value: string) => string;
  workType: WorkTypeKey | '';
  setWorkType: (val: WorkTypeKey) => void;
  otherWorkType: string;
  setOtherWorkType: (val: string) => void;
  workersCount: number;
  setWorkersCount: (updater: (prev: number) => number) => void;
  setWorkersCountDirect: (val: number) => void;
  district: string;
  setDistrict: (val: string) => void;
  area: string;
  setArea: (val: string) => void;
  payUnit: PayUnitKey;
  setPayUnit: (val: PayUnitKey) => void;
  payAmount: string;
  setPayAmount: (val: string) => void;
  payNegotiable: boolean;
  setPayNegotiable: (val: boolean) => void;
  shift: ShiftKey;
  setShift: (val: ShiftKey) => void;
  benefits: BenefitKey[];
  onToggleBenefit: (key: BenefitKey) => void;
  experience: ExperienceKey;
  setExperience: (val: ExperienceKey) => void;
  startUrgent: boolean;
  setStartUrgent: (val: boolean) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  note: string;
  setNote: (val: string) => void;
  fieldErrors: Partial<Record<FieldErrorKey, string>>;
  clearFieldError: (key: FieldErrorKey) => void;
  optionalExpanded: boolean;
  setOptionalExpanded: (updater: (prev: boolean) => boolean) => void;
}

export function PostStepWork({
  todayAd,
  lang,
  nepaliTypingEnabled,
  onToggleNepaliTyping,
  getNepaliPreview,
  workType,
  setWorkType,
  otherWorkType,
  setOtherWorkType,
  workersCount,
  setWorkersCount,
  setWorkersCountDirect,
  district,
  setDistrict,
  area,
  setArea,
  payUnit,
  setPayUnit,
  payAmount,
  setPayAmount,
  payNegotiable,
  setPayNegotiable,
  shift,
  setShift,
  benefits,
  onToggleBenefit,
  experience,
  setExperience,
  startUrgent,
  setStartUrgent,
  startDate,
  setStartDate,
  note,
  setNote,
  fieldErrors,
  clearFieldError,
  optionalExpanded,
  setOptionalExpanded,
}: PostStepWorkProps) {
  const copy = SITE_COPY[lang].postFieldJob;
  const [showMoreWorkTypes, setShowMoreWorkTypes] = useState(false);
  const [workSearch, setWorkSearch] = useState('');
  const [changingWorkType, setChangingWorkType] = useState(false);

  const startDateBs = useMemo(() => (startDate ? adToBs(startDate) : null), [startDate]);

  const filteredMoreKeys = useMemo(() => {
    const q = workSearch.trim().toLowerCase();
    if (!q) return MORE_WORK_TYPE_KEYS;
    return MORE_WORK_TYPE_KEYS.filter((k) => {
      const m = WORK_TYPE_META[k];
      return m.ne.toLowerCase().includes(q) || m.en.toLowerCase().includes(q);
    });
  }, [workSearch]);

  const showChooserGrid = !workType || changingWorkType;

  const renderWorkChip = (key: WorkTypeKey) => {
    const selected = workType === key;
    const item = WORK_TYPE_META[key];
    const Icon = item.icon;
    return (
      <button
        key={key}
        type="button"
        aria-pressed={selected}
        onClick={() => {
          setWorkType(key);
          setChangingWorkType(false);
          clearFieldError('workType');
          if (key !== 'other') clearFieldError('otherWorkType');
        }}
        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
          selected
            ? 'bg-primary border-primary text-on-primary'
            : 'bg-primary-soft border-primary-line text-[#1F2A37] hover:bg-primary-soft hover:border-primary/40'
        }`}
      >
        <Icon
          size={20}
          strokeWidth={1.75}
          className={`shrink-0 ${selected ? 'text-white' : 'text-primary'}`}
          aria-hidden="true"
        />
        <span className="text-sm font-semibold leading-[1.4] tracking-normal truncate">
          {item.ne}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-primary-dark leading-[1.4]">
          २. कामको विवरण · Work
        </h2>
        <NepaliTypingToggle
          enabled={nepaliTypingEnabled}
          onToggle={onToggleNepaliTyping}
        />
      </div>

      {/* 1. Compact Work Type Chooser */}
      <div id="field-work-type" tabIndex={-1} className="space-y-2.5 outline-none">
        <StepFieldLabel text={copy.workTypeLabelNe} required />

        {!showChooserGrid && workType ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-line bg-primary-soft px-3.5 py-2.5 min-h-[48px]">
            <div className="flex items-center gap-2.5 min-w-0">
              {(() => {
                const SelectedIcon = WORK_TYPE_META[workType].icon;
                return (
                  <SelectedIcon
                    size={20}
                    strokeWidth={1.75}
                    className="text-primary shrink-0"
                    aria-hidden="true"
                  />
                );
              })()}
              <span className="text-sm sm:text-base font-bold text-primary-dark truncate">
                {WORK_TYPE_META[workType].ne}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChangingWorkType(true)}
              className="min-h-[48px] -my-2 px-2.5 text-xs sm:text-sm font-semibold text-primary-dark hover:text-primary underline underline-offset-2 cursor-pointer"
            >
              बदल्नुहोस्
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TOP_WORK_TYPE_KEYS.map(renderWorkChip)}
            </div>

            {!showMoreWorkTypes ? (
              <button
                type="button"
                onClick={() => setShowMoreWorkTypes(true)}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 py-2 rounded-xl border border-primary-line bg-white hover:bg-primary-soft text-sm font-semibold text-primary-dark transition-colors cursor-pointer"
              >
                <span>अरु काम देखाउनुहोस्</span>
                <ChevronDown size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <div className="space-y-2.5 pt-1">
                <div className="relative">
                  <Search
                    size={20}
                    strokeWidth={1.75}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={workSearch}
                    onChange={(e) => setWorkSearch(e.target.value)}
                    placeholder="काम खोज्नुहोस्..."
                    aria-label="काम खोज्नुहोस्"
                    className="w-full min-h-[48px] pl-10 pr-3.5 py-2 rounded-xl border border-primary-line bg-primary-soft focus:bg-white focus:border-primary focus:outline-none text-sm text-[#1F2A37]"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredMoreKeys.map(renderWorkChip)}
                </div>
              </div>
            )}
          </div>
        )}

        {fieldErrors.workType && (
          <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
            {fieldErrors.workType}
          </p>
        )}

        {workType === 'other' && (
          <div className="pt-1 space-y-1.5">
            <StepFieldLabel
              htmlFor="field-other-work-type"
              text={copy.otherWorkTypeLabelNe}
              required
            />
            <input
              id="field-other-work-type"
              type="text"
              maxLength={60}
              value={otherWorkType}
              aria-invalid={Boolean(fieldErrors.otherWorkType)}
              onChange={(e) => {
                setOtherWorkType(e.target.value);
                clearFieldError('otherWorkType');
              }}
              placeholder={copy.otherWorkTypePlaceholder}
              className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-primary-soft focus:bg-white border text-sm focus:outline-none ${
                fieldErrors.otherWorkType
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-primary-line focus:border-primary'
              }`}
            />
            {nepaliTypingEnabled && (
              <NepaliTypingPreview
                preview={getNepaliPreview(otherWorkType)}
                onApply={(txt) => {
                  setOtherWorkType(txt.slice(0, 60));
                  clearFieldError('otherWorkType');
                }}
              />
            )}
            {fieldErrors.otherWorkType && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.otherWorkType}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. Workers Count Stepper (Required) */}
      <div className="space-y-2">
        <StepFieldLabel
          htmlFor="field-workers-count"
          text={copy.workersCountLabelNe}
        />
        <div className="inline-flex items-center gap-2 p-1 rounded-xl bg-primary-soft border border-primary-line">
          <button
            type="button"
            aria-label={copy.workersDecreaseAria}
            onClick={() => {
              setWorkersCount((c) => Math.max(1, c - 1));
              clearFieldError('workersCount');
            }}
            disabled={workersCount <= 1}
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl bg-white border border-primary-line text-primary-dark hover:border-primary disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <input
            id="field-workers-count"
            type="number"
            min={1}
            max={99}
            inputMode="numeric"
            value={workersCount}
            onChange={(e) => {
              const n = Math.floor(Number(e.target.value));
              if (Number.isFinite(n)) {
                setWorkersCountDirect(Math.min(99, Math.max(1, n)));
              } else {
                setWorkersCountDirect(1);
              }
              clearFieldError('workersCount');
            }}
            className="w-16 min-h-[48px] text-center bg-transparent text-base font-bold text-primary-dark tabular-nums focus:outline-none"
          />
          <button
            type="button"
            aria-label={copy.workersIncreaseAria}
            onClick={() => {
              setWorkersCount((c) => Math.min(99, c + 1));
              clearFieldError('workersCount');
            }}
            disabled={workersCount >= 99}
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl bg-primary-soft border border-primary-line text-primary-dark hover:border-primary disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        {fieldErrors.workersCount && (
          <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
            {fieldErrors.workersCount}
          </p>
        )}
      </div>

      {/* 3. District + Area (Required) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <StepFieldLabel
            htmlFor="field-district"
            text={copy.districtLabelNe}
            required
          />
          <select
            id="field-district"
            value={district}
            aria-invalid={Boolean(fieldErrors.district)}
            onChange={(e) => {
              setDistrict(e.target.value);
              clearFieldError('district');
            }}
            className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-primary-soft focus:bg-white border text-sm focus:outline-none ${
              fieldErrors.district
                ? 'border-rose-400 focus:border-rose-500'
                : 'border-primary-line focus:border-primary'
            }`}
          >
            <option value="">{copy.districtSelectPlaceholder}</option>
            {NEPAL_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {translateLocation(d, 'ne')}
              </option>
            ))}
          </select>
          {fieldErrors.district && (
            <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
              {fieldErrors.district}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <StepFieldLabel htmlFor="field-area" text={copy.areaLabelNe} />
          <input
            id="field-area"
            type="text"
            maxLength={80}
            value={area}
            aria-invalid={Boolean(fieldErrors.area)}
            onChange={(e) => {
              setArea(e.target.value);
              clearFieldError('area');
            }}
            placeholder={copy.areaPlaceholder}
            className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-primary-soft focus:bg-white border text-sm focus:outline-none ${
              fieldErrors.area
                ? 'border-rose-400 focus:border-rose-500'
                : 'border-primary-line focus:border-primary'
            }`}
          />
          {nepaliTypingEnabled && (
            <NepaliTypingPreview
              preview={getNepaliPreview(area)}
              onApply={(txt) => {
                setArea(txt.slice(0, 80));
                clearFieldError('area');
              }}
            />
          )}
          {fieldErrors.area && (
            <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
              {fieldErrors.area}
            </p>
          )}
        </div>
      </div>

      {/* 4. Pay Type & Amount (Required) */}
      <div className="space-y-2.5">
        <StepFieldLabel text={copy.payLabelNe} required={!payNegotiable} />
        <div className="grid grid-cols-2 gap-2">
          {PAY_UNIT_KEYS.map((unitKey) => {
            const selected = payUnit === unitKey;
            const unit = copy.payUnits[unitKey];
            return (
              <button
                key={unitKey}
                type="button"
                aria-pressed={selected}
                onClick={() => setPayUnit(unitKey)}
                className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                  selected
                    ? 'bg-primary border-primary text-on-primary'
                    : 'bg-primary-soft border-primary-line text-[#1F2A37] hover:border-primary'
                }`}
              >
                <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                  {unit.ne}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-primary-dark pointer-events-none">
              रु.
            </span>
            <input
              id="field-pay-amount"
              type="text"
              inputMode="numeric"
              disabled={payNegotiable}
              value={payAmount}
              aria-invalid={Boolean(fieldErrors.payAmount)}
              onChange={(e) => {
                const cleaned = fromNepaliDigits(e.target.value).replace(/[^0-9]/g, '');
                setPayAmount(cleaned);
                clearFieldError('payAmount');
              }}
              placeholder={copy.payAmountPlaceholder}
              className={`w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium focus:outline-none ${
                payNegotiable
                  ? 'bg-primary-soft border-primary-line text-muted'
                  : fieldErrors.payAmount
                    ? 'bg-primary-soft focus:bg-white border-rose-400 focus:border-rose-500'
                    : 'bg-primary-soft focus:bg-white border-primary-line focus:border-primary'
              }`}
            />
          </div>

          <label className="min-h-[48px] px-3.5 py-2 rounded-xl bg-primary-soft border border-primary-line flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={payNegotiable}
              onChange={(e) => {
                setPayNegotiable(e.target.checked);
                if (e.target.checked) clearFieldError('payAmount');
              }}
              className="w-5 h-5 accent-primary-dark rounded shrink-0"
            />
            <span className="text-sm font-semibold text-primary-dark leading-[1.4] tracking-normal">
              {copy.negotiableLabelNe}
            </span>
          </label>
        </div>
        {fieldErrors.payAmount && (
          <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
            {fieldErrors.payAmount}
          </p>
        )}
      </div>

      {/* 5. Optional Details Accordion */}
      <div className="pt-2 border-t border-primary-line">
        <button
          type="button"
          aria-expanded={optionalExpanded}
          onClick={() => setOptionalExpanded((v) => !v)}
          className="w-full min-h-[48px] flex items-center justify-between gap-2 rounded-xl border border-primary-line bg-primary-soft hover:bg-primary-soft px-4 py-2.5 text-sm font-bold text-primary-dark transition-colors cursor-pointer"
        >
          <span>थप विवरण (ऐच्छिक)</span>
          {optionalExpanded ? (
            <ChevronUp size={20} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown size={20} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {optionalExpanded && (
          <div className="pt-4 space-y-5">
            {/* Experience */}
            <div className="space-y-2">
              <StepFieldLabel text={copy.experienceLabelNe} />
              <div className="grid grid-cols-3 gap-2">
                {EXPERIENCE_KEYS.map((key) => {
                  const selected = experience === key;
                  const exp = copy.experiences[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setExperience(key)}
                      className={`min-h-[48px] px-2.5 sm:px-3 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                        selected
                          ? 'bg-primary border-primary text-on-primary'
                          : 'bg-primary-soft border-primary-line text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                        {exp.ne}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shift */}
            <div className="space-y-2">
              <StepFieldLabel text={copy.shiftLabelNe} />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SHIFT_KEYS.map((key) => {
                  const selected = shift === key;
                  const s = copy.shifts[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setShift(key)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-primary-dark border-primary-dark text-white'
                          : 'bg-primary-soft border-primary-line text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                        {s.ne}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Facilities / Benefits */}
            <div className="space-y-2">
              <StepFieldLabel text={copy.benefitsLabelNe} />
              <div className="flex flex-wrap gap-2">
                {BENEFIT_KEYS.map((key) => {
                  const selected = benefits.includes(key);
                  const b = copy.benefits[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggleBenefit(key)}
                      className={`min-h-[48px] px-3.5 py-2 rounded-xl border inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-primary-soft border-primary text-primary-dark font-semibold'
                          : 'bg-white border-primary-line text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <CheckCircle2
                        size={20}
                        strokeWidth={1.75}
                        className={`shrink-0 ${selected ? 'text-primary' : 'text-[#9CB3CC]'}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm leading-[1.4] tracking-normal">{b.ne}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Date / Urgent */}
            <div className="space-y-2.5">
              <StepFieldLabel text={copy.startLabelNe} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                <button
                  type="button"
                  aria-pressed={startUrgent}
                  onClick={() => {
                    const next = !startUrgent;
                    setStartUrgent(next);
                    if (next) clearFieldError('startDate');
                  }}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    startUrgent
                      ? 'bg-primary-soft border-primary text-primary-dark'
                      : 'bg-primary-soft border-primary-line text-[#1F2A37]'
                  }`}
                >
                  <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                    {copy.urgentStartLabelNe}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      startUrgent ? 'bg-primary' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        startUrgent ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <div className="space-y-1">
                  <label
                    htmlFor="field-start-date"
                    className="block text-xs font-medium text-muted leading-[1.4]"
                  >
                    {copy.startDateLabelNe}
                  </label>
                  <input
                    id="field-start-date"
                    type="date"
                    min={todayAd}
                    value={startDate}
                    aria-invalid={Boolean(fieldErrors.startDate)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartDate(val);
                      if (val) setStartUrgent(false);
                      clearFieldError('startDate');
                    }}
                    className={`w-full min-h-[48px] px-3.5 py-2 rounded-xl bg-primary-soft focus:bg-white border text-sm focus:outline-none ${
                      fieldErrors.startDate
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-primary-line focus:border-primary'
                    }`}
                  />
                  {!startUrgent && startDateBs && (
                    <p className="text-xs font-medium text-primary tabular-nums">
                      वि.सं.: {startDateBs.formattedNe}
                    </p>
                  )}
                </div>
              </div>
              {fieldErrors.startDate && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.startDate}
                </p>
              )}
            </div>

            {/* More Details / Note */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <StepFieldLabel htmlFor="field-note" text={copy.noteLabelNe} />
                <span className="text-xs font-medium text-muted tabular-nums shrink-0">
                  {toLocalizedDigits(note.length, lang)} / {toLocalizedDigits(300, lang)}
                </span>
              </div>
              <textarea
                id="field-note"
                rows={3}
                maxLength={300}
                value={note}
                aria-invalid={Boolean(fieldErrors.note)}
                onChange={(e) => {
                  setNote(e.target.value.slice(0, 300));
                  clearFieldError('note');
                }}
                placeholder={copy.notePlaceholder}
                className={`w-full px-3.5 py-2.5 rounded-xl bg-primary-soft focus:bg-white border text-sm leading-[1.45] focus:outline-none ${
                  fieldErrors.note
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-primary-line focus:border-primary'
                }`}
              />
              {nepaliTypingEnabled && (
                <NepaliTypingPreview
                  preview={getNepaliPreview(note)}
                  onApply={(txt) => {
                    setNote(txt.slice(0, 300));
                    clearFieldError('note');
                  }}
                />
              )}
              {fieldErrors.note && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.note}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
