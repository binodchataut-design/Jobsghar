import React from 'react';
import { Phone, Mail, MapPin, Globe } from 'lucide-react';
import type {
  CvAccentId,
  CvDocumentData,
  CvGovernmentAddress,
  CvLanguageItem,
} from '../../types/cv';
import { adToBs } from '../../lib/bsDate';

interface AccentTheme {
  text: string;
  bg: string;
  softBg: string;
  border: string;
  rule: string;
}

const ACCENT_THEMES: Record<CvAccentId, AccentTheme> = {
  'deep-blue': {
    text: 'text-[#1E4E8C]',
    bg: 'bg-[#1E4E8C]',
    softBg: 'bg-[#EAF3FC]',
    border: 'border-[#1E4E8C]',
    rule: 'border-[#C5DDF7]',
  },
  'mild-blue': {
    text: 'text-[#2B6CB0]',
    bg: 'bg-[#4A90D9]',
    softBg: 'bg-[#EDF5FD]',
    border: 'border-[#4A90D9]',
    rule: 'border-[#CCE2F8]',
  },
  'steel-blue': {
    text: 'text-[#2B5B84]',
    bg: 'bg-[#2B5B84]',
    softBg: 'bg-[#ECF2F8]',
    border: 'border-[#2B5B84]',
    rule: 'border-[#CBD9E6]',
  },
  'slate-gray': {
    text: 'text-[#334155]',
    bg: 'bg-[#334155]',
    softBg: 'bg-[#F1F5F9]',
    border: 'border-[#334155]',
    rule: 'border-[#CBD5E1]',
  },
  charcoal: {
    text: 'text-[#1F2A37]',
    bg: 'bg-[#1F2A37]',
    softBg: 'bg-[#F3F4F6]',
    border: 'border-[#1F2A37]',
    rule: 'border-[#D1D5DB]',
  },
};

function formatDateSpan(
  startMonth: string,
  startYear: string,
  endMonth: string,
  endYear: string,
  isCurrent: boolean
): string {
  const start = [startMonth.trim(), startYear.trim()].filter(Boolean).join(' ');
  const end = isCurrent
    ? 'Present'
    : [endMonth.trim(), endYear.trim()].filter(Boolean).join(' ');
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}

function formatGovAddress(addr: CvGovernmentAddress): string {
  const parts: string[] = [];
  if (addr.tole.trim()) parts.push(addr.tole.trim());
  const localWard = [
    addr.localLevel.trim(),
    addr.wardNo.trim() ? `Ward-${addr.wardNo.trim()}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  if (localWard) parts.push(localWard);
  if (addr.district.trim()) parts.push(addr.district.trim());
  if (addr.province.trim()) parts.push(addr.province.trim());
  return parts.join(', ');
}

function getLangRating(
  lang: CvLanguageItem,
  field: 'speaking' | 'reading' | 'writing'
): 'Good' | 'Average' | 'Poor' {
  const explicit = lang[field];
  if (explicit) return explicit;
  if (lang.level === 'Native' || lang.level === 'Fluent') return 'Good';
  if (lang.level === 'Basic') return 'Poor';
  return 'Average';
}

export function CvDescriptionText({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const lines = text.split(/\r?\n/);
  const blocks: Array<{ type: 'ul'; items: string[] } | { type: 'p'; text: string }> = [];
  let listBuf: string[] = [];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (listBuf.length > 0) {
        blocks.push({ type: 'ul', items: listBuf });
        listBuf = [];
      }
      continue;
    }
    const bulletMatch = trimmed.match(/^(?:[-•*]|\u2022|\d+\))\s+(.*)$/);
    if (bulletMatch) {
      listBuf.push(bulletMatch[1]);
    } else {
      if (listBuf.length > 0) {
        blocks.push({ type: 'ul', items: listBuf });
        listBuf = [];
      }
      blocks.push({ type: 'p', text: trimmed });
    }
  }
  if (listBuf.length > 0) {
    blocks.push({ type: 'ul', items: listBuf });
  }

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {blocks.map((block, idx) =>
        block.type === 'ul' ? (
          <ul key={idx} className="list-disc pl-4 space-y-0.5 leading-[1.45] text-left [overflow-wrap:anywhere]">
            {block.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={idx} className="cv-prose-justify leading-[1.5]">
            {block.text}
          </p>
        )
      )}
    </div>
  );
}

export function CvPreviewSheet({
  cv,
  forExport = false,
}: {
  cv: CvDocumentData;
  forExport?: boolean;
}) {
  const theme = ACCENT_THEMES[cv.accentColor] || ACCENT_THEMES['deep-blue'];
  const p = cv.personal;
  const gov = cv.government;

  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const showPhoto = Boolean(p.showPhoto && p.photoDataUrl);
  const showExtras = Boolean(
    p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())
  );

  const validExperiences = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  const validEducation = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  const validLanguages = cv.languages.filter((l) => l.name.trim());
  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  const validProjects = cv.projects.filter((pr) => pr.name.trim() || pr.description.trim());
  const validVolunteering = cv.volunteering.filter(
    (v) => v.title.trim() || v.organization.trim() || v.description.trim()
  );
  const validReferences = cv.references.filter((r) => r.name.trim() || r.organization.trim());
  const showReferencesSection = cv.referencesAvailableOnRequest || validReferences.length > 0;

  const hasGovSpecificContent = Boolean(
    gov.fullNameNepali.trim() ||
      gov.citizenshipNumber.trim() ||
      gov.fatherName.trim() ||
      gov.motherName.trim() ||
      gov.keyExperienceStatement.trim() ||
      gov.trainingsDelivered.length
  );

  const hasAnyContent = Boolean(
    p.fullName.trim() ||
      p.headline.trim() ||
      p.phone.trim() ||
      p.email.trim() ||
      fullAddress ||
      p.portfolioUrl.trim() ||
      cv.summary.trim() ||
      validExperiences.length ||
      validEducation.length ||
      validSkills.length ||
      validLanguages.length ||
      validTrainings.length ||
      validProjects.length ||
      validVolunteering.length ||
      validReferences.length ||
      (cv.template === 'loksewa' && hasGovSpecificContent)
  );

  const baseSizeClass =
    cv.fontSize === 'small'
      ? 'text-[11px] leading-[1.44] cv-print-size-small'
      : 'text-[12px] sm:text-[12.5px] leading-[1.5] cv-print-size-normal';

  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );

  const renderSummaryBlocks = (summaryText: string) => {
    const paragraphs = summaryText
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    return (
      <div className="space-y-1.5">
        {paragraphs.map((para, idx) => (
          <p key={idx} className="cv-prose-justify leading-[1.5]">
            {para}
          </p>
        ))}
      </div>
    );
  };

  const renderMainSections = (options: {
    classicBlack?: boolean;
    compact?: boolean;
    omitSidebarSections?: boolean;
  }) => {
    const isClassic = Boolean(options.classicBlack);
    const isCompact = Boolean(options.compact);
    const headingClass = isClassic
      ? 'font-heading text-[11.5px] font-bold uppercase tracking-wider text-[#000000] border-b border-[#000000] pb-0.5 mb-2 break-after-avoid'
      : `font-heading ${
          isCompact ? 'text-[11px] mb-1.5' : 'text-[12px] mb-2'
        } font-bold uppercase tracking-wider ${theme.text} border-b ${theme.rule} pb-0.5 break-after-avoid`;

    const sectionSpacing = isCompact ? 'space-y-3' : 'space-y-4';
    const itemSpacing = isCompact ? 'space-y-2' : 'space-y-3';

    return (
      <div className={sectionSpacing}>
        {cv.summary.trim() && (
          <section className="break-inside-avoid">
            <h2 className={headingClass}>Professional Summary</h2>
            {renderSummaryBlocks(cv.summary.trim())}
          </section>
        )}

        {validExperiences.length > 0 && (
          <section>
            <h2 className={headingClass}>Work Experience</h2>
            <div className={itemSpacing}>
              {validExperiences.map((exp) => {
                const dateRange =
                  exp.dateRangeOverride?.trim() ||
                  formatDateSpan(
                    exp.startMonth,
                    exp.startYear,
                    exp.endMonth,
                    exp.endYear,
                    exp.isCurrent
                  );
                return (
                  <div key={exp.id} className="break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-heading font-bold text-[#111827]">
                        {exp.jobTitle.trim() || 'Role'}
                      </h3>
                      {dateRange && (
                        <span className="text-[0.88em] text-[#4B5563] tabular-nums">
                          {dateRange}
                        </span>
                      )}
                    </div>
                    {(exp.organization.trim() || exp.location.trim()) && (
                      <p
                        className={`text-[0.92em] font-medium ${
                          isClassic ? 'text-[#374151]' : theme.text
                        } mb-1`}
                      >
                        {[exp.organization.trim(), exp.location.trim()].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {exp.description.trim() && (
                      <CvDescriptionText text={exp.description.trim()} compact={isCompact} />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {validEducation.length > 0 && (
          <section>
            <h2 className={headingClass}>Education</h2>
            <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
              {validEducation.map((edu) => {
                const years = [edu.startYear.trim(), edu.endYear.trim()].filter(Boolean).join(' – ');
                return (
                  <div key={edu.id} className="break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-heading font-semibold text-[#111827]">
                        {edu.degree.trim() || 'Qualification'}
                      </h3>
                      {years && (
                        <span className="text-[0.88em] text-[#4B5563] tabular-nums">{years}</span>
                      )}
                    </div>
                    {(edu.institution.trim() || edu.faculty?.trim() || edu.grade.trim()) && (
                      <p className="text-[0.92em] text-[#4B5563]">
                        {[edu.institution.trim(), edu.faculty?.trim(), edu.grade.trim()]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!options.omitSidebarSections && (validSkills.length > 0 || validLanguages.length > 0) && (
          <div
            className={
              isCompact && validSkills.length > 0 && validLanguages.length > 0
                ? 'grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3'
                : sectionSpacing
            }
          >
            {validSkills.length > 0 && (
              <section className="break-inside-avoid">
                <h2 className={headingClass}>Skills</h2>
                {isClassic || isCompact ? (
                  <p className="leading-[1.45]">{validSkills.join(' · ')}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {validSkills.map((skill, i) => (
                      <span
                        key={`${skill}-${i}`}
                        className={`px-2 py-0.5 rounded text-[0.88em] font-medium ${theme.softBg} ${theme.text}`}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {validLanguages.length > 0 && (
              <section className="break-inside-avoid">
                <h2 className={headingClass}>Languages</h2>
                <p>
                  {validLanguages.map((l) => `${l.name.trim()} (${l.level})`).join(' · ')}
                </p>
              </section>
            )}
          </div>
        )}

        {validTrainings.length > 0 && (
          <section>
            <h2 className={headingClass}>Training &amp; Certifications</h2>
            <div className={isCompact ? 'space-y-1' : 'space-y-1.5'}>
              {validTrainings.map((t) => (
                <div key={t.id} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-semibold text-[#111827]">{t.title.trim()}</span>
                    {(t.duration?.trim() || t.year.trim()) && (
                      <span className="text-[0.88em] text-[#4B5563] tabular-nums">
                        {t.duration?.trim() || t.year.trim()}
                      </span>
                    )}
                  </div>
                  {(t.provider.trim() || t.notes.trim()) && (
                    <p className="text-[0.92em] text-[#4B5563]">
                      {[t.provider.trim(), t.notes.trim()].filter(Boolean).join(' — ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {validProjects.length > 0 && (
          <section>
            <h2 className={headingClass}>Projects</h2>
            <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
              {validProjects.map((pr) => (
                <div key={pr.id} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-semibold text-[#111827]">{pr.name.trim()}</span>
                    {pr.roleOrYear.trim() && (
                      <span className="text-[0.88em] text-[#4B5563]">{pr.roleOrYear.trim()}</span>
                    )}
                  </div>
                  {pr.url.trim() && (
                    <p className="text-[0.86em] text-[#4B5563] break-all">{pr.url.trim()}</p>
                  )}
                  {pr.description.trim() && (
                    <CvDescriptionText text={pr.description.trim()} compact={isCompact} />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {validVolunteering.length > 0 && (
          <section>
            <h2 className={headingClass}>Volunteering &amp; Achievements</h2>
            <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
              {validVolunteering.map((v) => (
                <div key={v.id} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-semibold text-[#111827]">{v.title.trim()}</span>
                    {v.year.trim() && (
                      <span className="text-[0.88em] text-[#4B5563] tabular-nums">
                        {v.year.trim()}
                      </span>
                    )}
                  </div>
                  {v.organization.trim() && (
                    <p className="text-[0.92em] text-[#4B5563]">{v.organization.trim()}</p>
                  )}
                  {v.description.trim() && (
                    <CvDescriptionText text={v.description.trim()} compact={isCompact} />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {showReferencesSection && (
          <section className="break-inside-avoid">
            <h2 className={headingClass}>References</h2>
            {cv.referencesAvailableOnRequest ? (
              <p className="text-[#374151]">References available on request.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {validReferences.map((r) => (
                  <div key={r.id} className="break-inside-avoid">
                    <p className="font-semibold text-[#111827]">{r.name.trim()}</p>
                    {(r.title.trim() || r.organization.trim()) && (
                      <p className="text-[0.9em] text-[#4B5563]">
                        {[r.title.trim(), r.organization.trim()].filter(Boolean).join(', ')}
                      </p>
                    )}
                    {(r.phone.trim() || r.email.trim()) && (
                      <p className="text-[0.88em] text-[#4B5563] break-all">
                        {[r.phone.trim(), r.email.trim()].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    );
  };

  if (!hasAnyContent && cv.template !== 'loksewa') {
    return (
      <div
        id="cv-print-sheet"
        className="w-full min-h-[640px] sm:min-h-[820px] bg-white rounded-xl border border-[#DCE8F6] shadow-[0_8px_28px_rgba(30,78,140,0.08)] p-8 flex flex-col items-center justify-center text-center space-y-3"
      >
        <p className="font-heading text-lg font-bold text-[#1E4E8C]">Your live A4 CV preview</p>
        <p className="text-sm text-[#6B7A8C] max-w-sm leading-relaxed">
          Start typing your details on the left or click &quot;Load sample CV&quot; above to preview
          how your resume looks on A4 paper.
        </p>
      </div>
    );
  }

  // Computed BS/AD strings for Loksewa table
  const dobBsDisplay =
    gov.dobBs.trim() || (p.dateOfBirth ? adToBs(p.dateOfBirth)?.formattedShortEn || '' : '');
  const dobAdDisplay = p.dateOfBirth.trim();
  const dobCombined = [
    dobBsDisplay ? `BS: ${dobBsDisplay}` : '',
    dobAdDisplay ? `AD: ${dobAdDisplay}` : '',
  ]
    .filter(Boolean)
    .join(' / ');

  const citIssueCombined = [
    gov.citizenshipIssueDateBs.trim() ? `BS: ${gov.citizenshipIssueDateBs.trim()}` : '',
    gov.citizenshipIssueDateAd.trim() ? `AD: ${gov.citizenshipIssueDateAd.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' / ');

  const permAddressText = formatGovAddress(gov.permanentAddress) || fullAddress;
  const tempAddressText = formatGovAddress(gov.temporaryAddress) || fullAddress;

  const sheetBorderClass = forExport
    ? 'border-0 rounded-none shadow-none min-h-0'
    : 'rounded-xl border border-[#DCE8F6] shadow-[0_8px_32px_rgba(30,78,140,0.09)] print:border-0 print:rounded-none print:shadow-none print:min-h-0';

  return (
    <div
      id="cv-print-sheet"
      className={`cv-sheet-print font-nepali w-full min-h-[700px] sm:min-h-[900px] bg-[#FFFFFF] text-[#1F2A37] overflow-hidden ${sheetBorderClass} ${baseSizeClass}`}
    >
      {/* TEMPLATE 1: CLASSIC (Black & White Single Column) */}
      {cv.template === 'classic' && (
        <div className={forExport ? 'p-0 space-y-5' : 'p-6 sm:p-9 print:p-0 space-y-5'}>
          <header className="border-b-2 border-[#000000] pb-4 flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <h1 className="font-heading text-[1.75em] font-bold text-[#000000] leading-tight">
                {p.fullName.trim() || 'Your Full Name'}
              </h1>
              {p.headline.trim() && (
                <p className="text-[1.08em] font-medium text-[#374151]">{p.headline.trim()}</p>
              )}
              {contactItems.length > 0 && (
                <p className="text-[0.9em] text-[#374151] pt-1 break-words">
                  {contactItems.join(' | ')}
                </p>
              )}
              {showExtras && (
                <p className="text-[0.88em] text-[#4B5563]">
                  {[
                    p.dateOfBirth.trim() ? `Date of Birth: ${p.dateOfBirth.trim()}` : '',
                    p.nationality.trim() ? `Nationality: ${p.nationality.trim()}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              )}
            </div>
            {showPhoto && (
              <img
                src={p.photoDataUrl}
                alt={p.fullName || 'Candidate photo'}
                className="w-20 h-20 object-cover border border-[#9CA3AF] shrink-0"
              />
            )}
          </header>

          {renderMainSections({ classicBlack: true })}
        </div>
      )}

      {/* TEMPLATE 2: MODERN BLUE (Sidebar + Main Column) */}
      {cv.template === 'modern-blue' && (
        <div
          className={`grid ${
            forExport ? 'grid-cols-12 min-h-0' : 'grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0'
          }`}
        >
          <aside
            className={`${
              forExport ? 'col-span-4 p-5 border-r' : 'sm:col-span-4 print:col-span-4 p-5 sm:p-6 print:p-5 border-b sm:border-b-0 sm:border-r print:border-r'
            } ${theme.softBg} space-y-5 ${theme.rule}`}
          >
            {showPhoto && (
              <div className="flex justify-center sm:justify-start">
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Candidate photo'}
                  className={`w-24 h-24 rounded-xl object-cover border-2 ${theme.border} bg-[#FFFFFF]`}
                />
              </div>
            )}

            {contactItems.length > 0 && (
              <section className="space-y-2 break-inside-avoid">
                <h2
                  className={`font-heading text-[11px] font-bold uppercase tracking-wider ${theme.text} border-b ${theme.rule} pb-1`}
                >
                  Contact
                </h2>
                <div className="space-y-1.5 text-[0.9em] text-[#1F2A37] break-words">
                  {p.phone.trim() && (
                    <div className="flex items-start gap-2">
                      <Phone className={`w-3.5 h-3.5 ${theme.text} shrink-0 mt-0.5`} />
                      <span>{p.phone.trim()}</span>
                    </div>
                  )}
                  {p.email.trim() && (
                    <div className="flex items-start gap-2">
                      <Mail className={`w-3.5 h-3.5 ${theme.text} shrink-0 mt-0.5`} />
                      <span className="break-all">{p.email.trim()}</span>
                    </div>
                  )}
                  {fullAddress && (
                    <div className="flex items-start gap-2">
                      <MapPin className={`w-3.5 h-3.5 ${theme.text} shrink-0 mt-0.5`} />
                      <span>{fullAddress}</span>
                    </div>
                  )}
                  {p.portfolioUrl.trim() && (
                    <div className="flex items-start gap-2">
                      <Globe className={`w-3.5 h-3.5 ${theme.text} shrink-0 mt-0.5`} />
                      <span className="break-all">{p.portfolioUrl.trim()}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {showExtras && (
              <section className="space-y-1.5 break-inside-avoid">
                <h2
                  className={`font-heading text-[11px] font-bold uppercase tracking-wider ${theme.text} border-b ${theme.rule} pb-1`}
                >
                  Personal
                </h2>
                {p.dateOfBirth.trim() && (
                  <p className="text-[0.9em]">
                    <span className="font-semibold">DOB:</span> {p.dateOfBirth.trim()}
                  </p>
                )}
                {p.nationality.trim() && (
                  <p className="text-[0.9em]">
                    <span className="font-semibold">Nationality:</span> {p.nationality.trim()}
                  </p>
                )}
              </section>
            )}

            {validSkills.length > 0 && (
              <section className="space-y-2 break-inside-avoid">
                <h2
                  className={`font-heading text-[11px] font-bold uppercase tracking-wider ${theme.text} border-b ${theme.rule} pb-1`}
                >
                  Skills
                </h2>
                <ul className="space-y-1 text-[0.9em] text-left">
                  {validSkills.map((skill, idx) => (
                    <li key={`${skill}-${idx}`} className="leading-snug">
                      • {skill}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {validLanguages.length > 0 && (
              <section className="space-y-2 break-inside-avoid">
                <h2
                  className={`font-heading text-[11px] font-bold uppercase tracking-wider ${theme.text} border-b ${theme.rule} pb-1`}
                >
                  Languages
                </h2>
                <div className="space-y-1 text-[0.9em]">
                  {validLanguages.map((lang) => (
                    <div key={lang.id} className="flex justify-between gap-2">
                      <span className="font-medium">{lang.name.trim()}</span>
                      <span className="text-[#4B5563] text-[0.9em]">{lang.level}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>

          <div
            className={`${
              forExport ? 'col-span-8 p-6' : 'sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6'
            } space-y-4`}
          >
            <header className={`border-b-2 ${theme.border} pb-3`}>
              <h1 className={`font-heading text-[1.8em] font-bold ${theme.text} leading-tight`}>
                {p.fullName.trim() || 'Your Full Name'}
              </h1>
              {p.headline.trim() && (
                <p className="text-[1.08em] font-medium text-[#374151] mt-0.5">
                  {p.headline.trim()}
                </p>
              )}
            </header>

            {renderMainSections({ omitSidebarSections: true })}
          </div>
        </div>
      )}

      {/* TEMPLATE 3: COMPACT (Dense 1-Page ATS) */}
      {cv.template === 'compact' && (
        <div className={forExport ? 'p-0 space-y-3' : 'p-5 sm:p-7 print:p-0 space-y-3'}>
          <header className={`border-b-2 ${theme.border} pb-2.5 flex items-center justify-between gap-4`}>
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5">
                <h1 className={`font-heading text-[1.55em] font-bold ${theme.text} leading-tight`}>
                  {p.fullName.trim() || 'Your Full Name'}
                </h1>
                {p.headline.trim() && (
                  <span className="text-[1em] font-semibold text-[#374151]">
                    — {p.headline.trim()}
                  </span>
                )}
              </div>
              {contactItems.length > 0 && (
                <p className="text-[0.88em] text-[#4B5563] break-words">
                  {contactItems.join(' · ')}
                </p>
              )}
              {showExtras && (
                <p className="text-[0.85em] text-[#4B5563]">
                  {[
                    p.dateOfBirth.trim() ? `DOB: ${p.dateOfBirth.trim()}` : '',
                    p.nationality.trim() ? `Nationality: ${p.nationality.trim()}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
            {showPhoto && (
              <img
                src={p.photoDataUrl}
                alt={p.fullName || 'Candidate photo'}
                className="w-16 h-16 rounded-lg object-cover border border-[#DCE8F6] shrink-0"
              />
            )}
          </header>

          {renderMainSections({ compact: true })}
        </div>
      )}

      {/* TEMPLATE 4: NEPAL GOVERNMENT (LOKSEWA STYLE - Formal B&W Bilingual Tables) */}
      {cv.template === 'loksewa' && (
        <div
          className={`${
            forExport ? 'p-0 space-y-3.5' : 'p-5 sm:p-8 print:p-0 space-y-3.5'
          } text-[#000000] bg-[#FFFFFF]`}
        >
          {/* Format Label + Bilingual Document Title + Passport Photo Box */}
          <div className="flex items-start justify-between gap-4 border-b-2 border-[#000000] pb-3">
            <div className="space-y-1 flex-1 min-w-0">
              <p className="text-[0.78em] text-[#374151] italic">
                Common government application format. Always follow the exact format in the vacancy notice.
              </p>
              <h1 className="font-heading text-[1.45em] font-bold text-[#000000] leading-snug">
                वैयक्तिक विवरण / Curriculum Vitae
              </h1>
              {(gov.fullNameNepali.trim() || p.fullName.trim()) && (
                <p className="text-[1.08em] font-bold text-[#000000]">
                  {[gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ')}
                </p>
              )}
              {p.headline.trim() && (
                <p className="text-[0.95em] text-[#111827]">
                  <span className="font-semibold">आवेदित पद / Post Applied:</span> {p.headline.trim()}
                </p>
              )}
            </div>

            {/* Passport-size photo box */}
            <div className="w-[88px] h-[108px] border border-[#000000] flex items-center justify-center text-center p-1 shrink-0 bg-[#FFFFFF]">
              {showPhoto ? (
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Passport photo'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[9.5px] leading-tight text-[#4B5563]">
                  पासपोर्ट साइज फोटो
                  <br />
                  Passport Size Photo
                </span>
              )}
            </div>
          </div>

          {/* 1. Personal & Citizenship Details Table */}
          <section className="break-inside-avoid">
            <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
              १. व्यक्तिगत विवरण / Personal Details
            </h2>
            <table className="w-full border-collapse border border-[#000000] text-[0.9em]">
              <tbody>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[36%]">
                    पूरा नाम (नेपाली / English)
                  </td>
                  <td className="border border-[#000000] px-2 py-1" colSpan={3}>
                    {[gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ') || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">लिङ्ग / Gender</td>
                  <td className="border border-[#000000] px-2 py-1 w-[20%]">{gov.gender || '—'}</td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[22%]">
                    वैवाहिक स्थिति / Marital Status
                  </td>
                  <td className="border border-[#000000] px-2 py-1">{gov.maritalStatus || '—'}</td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    जन्म मिति / Date of Birth (BS &amp; AD)
                  </td>
                  <td className="border border-[#000000] px-2 py-1 tabular-nums" colSpan={3}>
                    {dobCombined || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    नागरिकता नं. / Citizenship No.
                  </td>
                  <td className="border border-[#000000] px-2 py-1 tabular-nums">
                    {gov.citizenshipNumber.trim() || '—'}
                  </td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    जारी जिल्ला / Issuing District
                  </td>
                  <td className="border border-[#000000] px-2 py-1">
                    {gov.citizenshipDistrict.trim() || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    नागरिकता जारी मिति / Issue Date
                  </td>
                  <td className="border border-[#000000] px-2 py-1 tabular-nums">
                    {citIssueCombined || '—'}
                  </td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    राष्ट्रियता / Nationality
                  </td>
                  <td className="border border-[#000000] px-2 py-1">
                    {p.nationality.trim() || 'Nepali'}
                  </td>
                </tr>
                {gov.showInclusionFields && (
                  <tr>
                    <td className="border border-[#000000] px-2 py-1 font-semibold">
                      समावेशी समूह / Inclusion Group
                    </td>
                    <td className="border border-[#000000] px-2 py-1">
                      {gov.inclusionGroup.trim() || '—'}
                    </td>
                    <td className="border border-[#000000] px-2 py-1 font-semibold">
                      अपाङ्गता / Disability Status
                    </td>
                    <td className="border border-[#000000] px-2 py-1">
                      {gov.disabilityStatus.trim() || '—'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          {/* 2. Family Details */}
          <section className="break-inside-avoid">
            <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
              २. पारिवारिक विवरण / Family Details
            </h2>
            <table className="w-full border-collapse border border-[#000000] text-[0.9em]">
              <tbody>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[28%]">
                    बुबाको नाम / Father&apos;s Name
                  </td>
                  <td className="border border-[#000000] px-2 py-1 w-[22%]">
                    {gov.fatherName.trim() || '—'}
                  </td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[28%]">
                    आमाको नाम / Mother&apos;s Name
                  </td>
                  <td className="border border-[#000000] px-2 py-1">
                    {gov.motherName.trim() || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    बाजेको नाम / Grandfather&apos;s Name
                  </td>
                  <td className="border border-[#000000] px-2 py-1">
                    {gov.grandfatherName.trim() || '—'}
                  </td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    पति/पत्नी / Spouse (Optional)
                  </td>
                  <td className="border border-[#000000] px-2 py-1">
                    {gov.spouseName.trim() || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 3. Address & Contact Details */}
          <section className="break-inside-avoid">
            <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
              ३. ठेगाना तथा सम्पर्क विवरण / Address &amp; Contact Details
            </h2>
            <table className="w-full border-collapse border border-[#000000] text-[0.9em]">
              <tbody>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[32%]">
                    स्थायी ठेगाना / Permanent Address
                  </td>
                  <td className="border border-[#000000] px-2 py-1" colSpan={3}>
                    {permAddressText || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    अस्थायी ठेगाना / Temporary Address
                  </td>
                  <td className="border border-[#000000] px-2 py-1" colSpan={3}>
                    {tempAddressText || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#000000] px-2 py-1 font-semibold">
                    मोबाइल नं. / Mobile No.
                  </td>
                  <td className="border border-[#000000] px-2 py-1 tabular-nums">
                    {p.phone.trim() || '—'}
                  </td>
                  <td className="border border-[#000000] px-2 py-1 font-semibold w-[18%]">
                    इमेल / Email
                  </td>
                  <td className="border border-[#000000] px-2 py-1 break-all">
                    {p.email.trim() || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 4. Educational Qualifications Table */}
          {validEducation.length > 0 && (
            <section className="break-inside-avoid">
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
                ४. शैक्षिक योग्यता / Educational Qualifications
              </h2>
              <table className="w-full border-collapse border border-[#000000] text-[0.88em]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className="border border-[#000000] px-2 py-1 text-left">तह / Level</th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      संस्था वा बोर्ड / Institution / Board
                    </th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      संकाय/विषय / Faculty
                    </th>
                    <th className="border border-[#000000] px-2 py-1 text-left">उत्तीर्ण वर्ष / Year</th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      श्रेणी / % / GPA
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {validEducation.map((edu) => (
                    <tr key={edu.id}>
                      <td className="border border-[#000000] px-2 py-1 font-medium">
                        {edu.degree.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1">
                        {edu.institution.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1">
                        {edu.faculty?.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 tabular-nums">
                        {edu.endYear.trim() || edu.startYear.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1">
                        {edu.grade.trim() || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 5. Training Received Table */}
          {validTrainings.length > 0 && (
            <section className="break-inside-avoid">
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
                ५. प्राप्त तालिम / Training Received
              </h2>
              <table className="w-full border-collapse border border-[#000000] text-[0.88em]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      तालिम दिने संस्था / Provider
                    </th>
                    <th className="border border-[#000000] px-2 py-1 text-left">विषय / Subject</th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      अवधि / मिति / Duration &amp; Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {validTrainings.map((trn) => (
                    <tr key={trn.id}>
                      <td className="border border-[#000000] px-2 py-1">
                        {trn.provider.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 font-medium">
                        {trn.title.trim() || '—'}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 tabular-nums">
                        {trn.duration?.trim() || trn.year.trim() || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Optional Training Delivered Table */}
          {gov.trainingsDelivered.some((t) => t.subject.trim() || t.organization.trim()) && (
            <section className="break-inside-avoid">
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
                प्रदान गरिएको तालिम / Training Delivered
              </h2>
              <table className="w-full border-collapse border border-[#000000] text-[0.88em]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className="border border-[#000000] px-2 py-1 text-left">विषय / Subject</th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      आयोजक संस्था / Organization
                    </th>
                    <th className="border border-[#000000] px-2 py-1 text-left">
                      अवधि / मिति / Duration
                    </th>
                    <th className="border border-[#000000] px-2 py-1 text-left">स्थान / Location</th>
                  </tr>
                </thead>
                <tbody>
                  {gov.trainingsDelivered
                    .filter((t) => t.subject.trim() || t.organization.trim())
                    .map((item) => (
                      <tr key={item.id}>
                        <td className="border border-[#000000] px-2 py-1 font-medium">
                          {item.subject.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-2 py-1">
                          {item.organization.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-2 py-1">
                          {item.durationOrDate.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-2 py-1">
                          {item.location.trim() || '—'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 6. Work Experience Table */}
          {validExperiences.length > 0 && (
            <section>
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1 break-after-avoid">
                ६. कार्य अनुभव (पछिल्लो अनुभव सुरुमा) / Work Experience (Most Recent First)
              </h2>
              <table className="w-full border-collapse border border-[#000000] text-[0.86em]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className="border border-[#000000] px-1.5 py-1 text-left">
                      अवधि (BS/AD)
                    </th>
                    <th className="border border-[#000000] px-1.5 py-1 text-left">
                      कार्यालय / Organization
                    </th>
                    <th className="border border-[#000000] px-1.5 py-1 text-left">पद / Position</th>
                    <th className="border border-[#000000] px-1.5 py-1 text-left">
                      कार्यस्थल / Station
                    </th>
                    <th className="border border-[#000000] px-1.5 py-1 text-left">प्रकार / Type</th>
                    <th className="border border-[#000000] px-1.5 py-1 text-left">
                      मुख्य जिम्मेवारी / Brief Duties
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {validExperiences.map((exp) => {
                    const dates =
                      exp.dateRangeOverride?.trim() ||
                      formatDateSpan(
                        exp.startMonth,
                        exp.startYear,
                        exp.endMonth,
                        exp.endYear,
                        exp.isCurrent
                      );
                    return (
                      <tr key={exp.id} className="break-inside-avoid align-top">
                        <td className="border border-[#000000] px-1.5 py-1 tabular-nums">
                          {dates || '—'}
                        </td>
                        <td className="border border-[#000000] px-1.5 py-1">
                          {exp.organization.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-1.5 py-1 font-medium">
                          {exp.jobTitle.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-1.5 py-1">
                          {exp.location.trim() || '—'}
                        </td>
                        <td className="border border-[#000000] px-1.5 py-1">
                          {exp.employmentSector || 'Non-Government'}
                        </td>
                        <td className="border border-[#000000] px-1.5 py-1">
                          {exp.description.trim() ? (
                            <CvDescriptionText text={exp.description.trim()} compact />
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {/* 7. Language Skills Table */}
          {validLanguages.length > 0 && (
            <section className="break-inside-avoid">
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
                ७. भाषिक ज्ञान / Language Skills
              </h2>
              <table className="w-full border-collapse border border-[#000000] text-[0.88em]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className="border border-[#000000] px-2 py-1 text-left">भाषा / Language</th>
                    <th className="border border-[#000000] px-2 py-1 text-center">बोल्न / Speaking</th>
                    <th className="border border-[#000000] px-2 py-1 text-center">पढ्न / Reading</th>
                    <th className="border border-[#000000] px-2 py-1 text-center">लेख्न / Writing</th>
                  </tr>
                </thead>
                <tbody>
                  {validLanguages.map((lang) => (
                    <tr key={lang.id}>
                      <td className="border border-[#000000] px-2 py-1 font-medium">
                        {lang.name.trim()}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 text-center">
                        {getLangRating(lang, 'speaking')}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 text-center">
                        {getLangRating(lang, 'reading')}
                      </td>
                      <td className="border border-[#000000] px-2 py-1 text-center">
                        {getLangRating(lang, 'writing')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 8. Key Experience and Qualifications Statement */}
          {gov.keyExperienceStatement.trim() && (
            <section className="break-inside-avoid">
              <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
                ८. मुख्य अनुभव तथा योग्यता विवरण / Key Experience &amp; Qualifications
              </h2>
              <div className="border border-[#000000] px-3 py-2 text-[0.9em]">
                <CvDescriptionText text={gov.keyExperienceStatement.trim()} />
              </div>
            </section>
          )}

          {/* 9. Attachments Checklist */}
          <section className="break-inside-avoid">
            <h2 className="font-heading text-[0.96em] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-1">
              ९. संलग्न कागजातहरूको विवरण / Attachments Checklist
            </h2>
            <div className="border border-[#000000] p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[0.86em]">
              {gov.attachments.map((att) => (
                <div key={att.id} className="flex items-start gap-2">
                  <span className="font-bold text-[1.05em] leading-none mt-0.5">
                    {att.checked ? '☑' : '☐'}
                  </span>
                  <span>
                    {att.labelNe} / {att.label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 10. Declaration, Date & Signature Box */}
          <footer className="break-inside-avoid border border-[#000000] p-3 space-y-4">
            <p className="text-[0.9em] font-medium text-[#000000] cv-prose-justify">
              I declare that the above information is true and correct. (माथि उल्लेखित सम्पूर्ण
              विवरण सत्य र तथ्यपरक छन् भनी घोषणा गर्दछु।)
            </p>
            <div className="flex flex-wrap items-end justify-between gap-6 pt-2">
              <div className="space-y-1 text-[0.88em]">
                <p>
                  <span className="font-semibold">मिति / Date:</span>{' '}
                  {gov.declarationDate.trim() || '_____________________'}
                </p>
              </div>
              <div className="flex flex-col items-center space-y-1">
                <div className="w-44 h-12 border border-[#000000] bg-[#FFFFFF]" />
                <span className="text-[0.85em] font-semibold">
                  आवेदकको दस्तखत / Applicant&apos;s Signature
                </span>
              </div>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
