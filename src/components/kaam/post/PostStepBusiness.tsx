import {
  KaamEmployerBusinessFields,
  type EmployerBusinessFieldKey,
  type EmployerBusinessFormState,
} from '../../KaamEmployerBusinessFields';
import { SITE_COPY, type SiteLanguage } from '../../../lib/i18n';

interface PostStepBusinessProps {
  businessForm: EmployerBusinessFormState;
  businessFieldErrors: Partial<Record<EmployerBusinessFieldKey, string>>;
  onChangeBusinessForm: (
    updater: (prev: EmployerBusinessFormState) => EmployerBusinessFormState
  ) => void;
  onClearBusinessError: (field: EmployerBusinessFieldKey) => void;
  lang: SiteLanguage;
  nepaliTypingEnabled: boolean;
  onToggleNepaliTyping: () => void;
  getNepaliPreview: (value: string) => string;
}

export function PostStepBusiness({
  businessForm,
  businessFieldErrors,
  onChangeBusinessForm,
  onClearBusinessError,
  lang,
  nepaliTypingEnabled,
  onToggleNepaliTyping,
  getNepaliPreview,
}: PostStepBusinessProps) {
  const employerCopy = SITE_COPY[lang].kaam.employer;
  const common = SITE_COPY[lang].common;

  return (
    <div id="post-business-section" className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.4]">
          १. व्यवसाय विवरण · Business
        </h2>
        <p className="text-xs sm:text-sm text-muted leading-[1.5]">
          {employerCopy.privacyBadge} · PAN प्रमाणित भएपछि जागिर प्रकाशित हुन्छ।
        </p>
      </div>

      <KaamEmployerBusinessFields
        form={businessForm}
        fieldErrors={businessFieldErrors}
        onChange={onChangeBusinessForm}
        onClearError={onClearBusinessError}
        lang={lang}
        nepaliTypingEnabled={nepaliTypingEnabled}
        onToggleNepaliTyping={onToggleNepaliTyping}
        getNepaliPreview={getNepaliPreview}
        nepalMobileSoftHint={common.nepalMobileSoftHint}
        idPrefix="post-biz"
        copy={{
          mobileNe: employerCopy.mobileNe,
          phonePlaceholder: employerCopy.phonePlaceholder,
          businessNameNe: employerCopy.businessNameNe,
          businessNamePlaceholder: employerCopy.businessNamePlaceholder,
          contactNameNe: employerCopy.contactNameNe,
          contactNamePlaceholder: employerCopy.contactNamePlaceholder,
          panNe: employerCopy.panNe,
          panPlaceholder: employerCopy.panPlaceholder,
          panHelper: employerCopy.panHelper,
          districtNe: employerCopy.districtNe,
          districtPlaceholder: employerCopy.districtPlaceholder,
        }}
      />
    </div>
  );
}
