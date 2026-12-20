import { NEPAL_DISTRICTS } from '../types/portal';
import { fromNepaliDigits } from '../lib/bsDate';
import { isLikelyNepalMobile } from '../lib/phone';
import {
  isValidEmployerPan,
  normalizeEmployerPan,
  normalizeEmployerPhone,
} from '../lib/employerProfile';
import { translateLocation, type SiteLanguage } from '../lib/i18n';
import { NepaliTypingPreview, NepaliTypingToggle } from './NepaliTypingToggle';

export interface EmployerBusinessFormState {
  businessName: string;
  contactName: string;
  phone: string;
  panNumber: string;
  district: string;
}

export const EMPTY_EMPLOYER_BUSINESS_FORM: EmployerBusinessFormState = {
  businessName: '',
  contactName: '',
  phone: '',
  panNumber: '',
  district: '',
};

export type EmployerBusinessFieldKey = keyof EmployerBusinessFormState;

export interface EmployerBusinessValidationCopy {
  businessName: string;
  contactName: string;
  phone: string;
  pan: string;
  district: string;
}

export function validateEmployerBusinessForm(
  form: EmployerBusinessFormState,
  errorsCopy: EmployerBusinessValidationCopy
): Partial<Record<EmployerBusinessFieldKey, string>> {
  const errs: Partial<Record<EmployerBusinessFieldKey, string>> = {};
  const biz = form.businessName.trim();
  if (biz.length < 2 || biz.length > 120) {
    errs.businessName = errorsCopy.businessName;
  }
  const contact = form.contactName.trim();
  if (contact.length < 2 || contact.length > 80) {
    errs.contactName = errorsCopy.contactName;
  }
  const phoneNorm = normalizeEmployerPhone(form.phone);
  if (!phoneNorm.valid) {
    errs.phone = errorsCopy.phone;
  }
  if (!isValidEmployerPan(form.panNumber)) {
    errs.panNumber = errorsCopy.pan;
  }
  if (!form.district || !NEPAL_DISTRICTS.includes(form.district)) {
    errs.district = errorsCopy.district;
  }
  return errs;
}

function FieldLabel({
  ne,
  required,
  htmlFor,
}: {
  ne: string;
  required?: boolean;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="block text-base font-bold text-[#1F2A37] leading-[1.45] tracking-normal">
        {ne}
        {required && (
          <span className="text-rose-600 ml-1" aria-hidden="true">
            *
          </span>
        )}
      </span>
    </label>
  );
}

export interface KaamEmployerBusinessFieldsProps {
  form: EmployerBusinessFormState;
  fieldErrors: Partial<Record<EmployerBusinessFieldKey, string>>;
  onChange: (updater: (prev: EmployerBusinessFormState) => EmployerBusinessFormState) => void;
  onClearError: (field: EmployerBusinessFieldKey) => void;
  lang: SiteLanguage;
  nepaliTypingEnabled: boolean;
  onToggleNepaliTyping: () => void;
  getNepaliPreview: (value: string) => string;
  nepalMobileSoftHint: string;
  idPrefix?: string;
  copy: {
    mobileNe: string;
    phonePlaceholder: string;
    businessNameNe: string;
    businessNamePlaceholder: string;
    contactNameNe: string;
    contactNamePlaceholder: string;
    panNe: string;
    panPlaceholder: string;
    panHelper: string;
    districtNe: string;
    districtPlaceholder: string;
  };
}

export function KaamEmployerBusinessFields({
  form,
  fieldErrors,
  onChange,
  onClearError,
  lang,
  nepaliTypingEnabled,
  onToggleNepaliTyping,
  getNepaliPreview,
  nepalMobileSoftHint,
  idPrefix = 'employer',
  copy,
}: KaamEmployerBusinessFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <NepaliTypingToggle
          enabled={nepaliTypingEnabled}
          onToggle={onToggleNepaliTyping}
        />
      </div>

      {/* Mobile Number */}
      <div className="space-y-1.5">
        <FieldLabel ne={copy.mobileNe} required htmlFor={`${idPrefix}-phone`} />
        <input
          id={`${idPrefix}-phone`}
          type="tel"
          inputMode="tel"
          maxLength={10}
          value={form.phone}
          onChange={(e) => {
            const digits = fromNepaliDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
            onChange((f) => ({ ...f, phone: digits }));
            onClearError('phone');
          }}
          placeholder={copy.phonePlaceholder}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37] tabular-nums"
        />
        {fieldErrors.phone && (
          <p role="alert" className="text-xs font-semibold text-rose-700">
            {fieldErrors.phone}
          </p>
        )}
        {!fieldErrors.phone &&
          form.phone.trim().length > 0 &&
          !isLikelyNepalMobile(form.phone) && (
            <p className="text-xs text-[#9A5B00] leading-[1.45]">
              {nepalMobileSoftHint}
            </p>
          )}
      </div>

      {/* Business Name */}
      <div className="space-y-1.5">
        <FieldLabel ne={copy.businessNameNe} required htmlFor={`${idPrefix}-business-name`} />
        <input
          id={`${idPrefix}-business-name`}
          type="text"
          maxLength={120}
          value={form.businessName}
          onChange={(e) => {
            const val = e.target.value;
            onChange((f) => ({ ...f, businessName: val }));
            onClearError('businessName');
          }}
          placeholder={copy.businessNamePlaceholder}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
        />
        {nepaliTypingEnabled && (
          <NepaliTypingPreview
            preview={getNepaliPreview(form.businessName)}
            onApply={(converted) => {
              onChange((f) => ({ ...f, businessName: converted.slice(0, 120) }));
              onClearError('businessName');
            }}
          />
        )}
        {fieldErrors.businessName && (
          <p role="alert" className="text-xs font-semibold text-rose-700">
            {fieldErrors.businessName}
          </p>
        )}
      </div>

      {/* Contact Person */}
      <div className="space-y-1.5">
        <FieldLabel ne={copy.contactNameNe} required htmlFor={`${idPrefix}-contact-name`} />
        <input
          id={`${idPrefix}-contact-name`}
          type="text"
          maxLength={80}
          value={form.contactName}
          onChange={(e) => {
            const val = e.target.value;
            onChange((f) => ({ ...f, contactName: val }));
            onClearError('contactName');
          }}
          placeholder={copy.contactNamePlaceholder}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
        />
        {nepaliTypingEnabled && (
          <NepaliTypingPreview
            preview={getNepaliPreview(form.contactName)}
            onApply={(converted) => {
              onChange((f) => ({ ...f, contactName: converted.slice(0, 80) }));
              onClearError('contactName');
            }}
          />
        )}
        {fieldErrors.contactName && (
          <p role="alert" className="text-xs font-semibold text-rose-700">
            {fieldErrors.contactName}
          </p>
        )}
      </div>

      {/* PAN + District */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <FieldLabel ne={copy.panNe} required htmlFor={`${idPrefix}-pan`} />
          <input
            id={`${idPrefix}-pan`}
            type="text"
            inputMode="numeric"
            maxLength={9}
            value={form.panNumber}
            onChange={(e) => {
              const norm = normalizeEmployerPan(e.target.value);
              onChange((f) => ({ ...f, panNumber: norm }));
              onClearError('panNumber');
            }}
            placeholder={copy.panPlaceholder}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37] font-mono tabular-nums"
          />
          <p className="text-xs text-muted leading-[1.45]">{copy.panHelper}</p>
          {fieldErrors.panNumber && (
            <p role="alert" className="text-xs font-semibold text-rose-700">
              {fieldErrors.panNumber}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <FieldLabel ne={copy.districtNe} required htmlFor={`${idPrefix}-district`} />
          <select
            id={`${idPrefix}-district`}
            value={form.district}
            onChange={(e) => {
              const val = e.target.value;
              onChange((f) => ({ ...f, district: val }));
              onClearError('district');
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
          >
            <option value="">{copy.districtPlaceholder}</option>
            {NEPAL_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {translateLocation(d, lang)}
              </option>
            ))}
          </select>
          {fieldErrors.district && (
            <p role="alert" className="text-xs font-semibold text-rose-700">
              {fieldErrors.district}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
