import React from 'react';
import { Phone, Mail, MapPin, Globe } from 'lucide-react';
import type { CvAccentId, CvDocumentData } from '../../types/cv';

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

function CvDescriptionText({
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
    const bulletMatch = trimmed.match(/^(?:[-•*]|\u2022)\s+(.*)$/);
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
          <ul key={idx} className="list-disc pl-4 space-y-0.5 leading-snug">
            {block.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={idx} className="leading-snug">
            {block.text}
          </p>
        )
      )}
    </div>
  );
}

export function CvPreviewSheet({ cv }: { cv: CvDocumentData }) {
  const theme = ACCENT_THEMES[cv.accentColor] || ACCENT_THEMES['deep-blue'];
  const p = cv.personal;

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
      validReferences.length
  );

  const baseSizeClass =
    cv.fontSize === 'small'
      ? 'text-[11px] leading-[1.42] cv-print-size-small'
      : 'text-[12px] sm:text-[12.5px] leading-[1.48] cv-print-size-normal';

  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );

  const renderMainSections = (options: {
    classicBlack?: boolean;
    compact?: boolean;
    omitSidebarSections?: boolean;
  }) => {
    const isClassic = Boolean(options.classicBlack);
    const isCompact = Boolean(options.compact);
    const headingClass = isClassic
      ? 'font-heading text-[11.5px] font-bold uppercase tracking-wider text-black border-b border-black pb-0.5 mb-2 break-after-avoid'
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
            <p className="whitespace-pre-line">{cv.summary.trim()}</p>
          </section>
        )}

        {validExperiences.length > 0 && (
          <section>
            <h2 className={headingClass}>Work Experience</h2>
            <div className={itemSpacing}>
              {validExperiences.map((exp) => {
                const dateRange = formatDateSpan(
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
                    {(edu.institution.trim() || edu.grade.trim()) && (
                      <p className="text-[0.92em] text-[#4B5563]">
                        {[edu.institution.trim(), edu.grade.trim()].filter(Boolean).join(' · ')}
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
                  <p>{validSkills.join(' · ')}</p>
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
                    {t.year.trim() && (
                      <span className="text-[0.88em] text-[#4B5563] tabular-nums">
                        {t.year.trim()}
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

  if (!hasAnyContent) {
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

  return (
    <div
      id="cv-print-sheet"
      className={`cv-sheet-print font-nepali w-full min-h-[700px] sm:min-h-[900px] bg-white text-[#1F2A37] rounded-xl border border-[#DCE8F6] shadow-[0_8px_32px_rgba(30,78,140,0.09)] overflow-hidden print:border-0 print:rounded-none print:shadow-none print:min-h-0 ${baseSizeClass}`}
    >
      {/* TEMPLATE 1: CLASSIC (Black & White Single Column) */}
      {cv.template === 'classic' && (
        <div className="p-6 sm:p-9 print:p-0 space-y-5">
          <header className="border-b-2 border-black pb-4 flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <h1 className="font-heading text-[1.75em] font-bold text-black leading-tight">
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
                className="w-20 h-20 object-cover border border-neutral-400 shrink-0"
              />
            )}
          </header>

          {renderMainSections({ classicBlack: true })}
        </div>
      )}

      {/* TEMPLATE 2: MODERN BLUE (Sidebar + Main Column) */}
      {cv.template === 'modern-blue' && (
        <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0">
          {/* Sidebar */}
          <aside
            className={`sm:col-span-4 print:col-span-4 ${theme.softBg} p-5 sm:p-6 print:p-5 space-y-5 border-b sm:border-b-0 sm:border-r print:border-r ${theme.rule}`}
          >
            {showPhoto && (
              <div className="flex justify-center sm:justify-start">
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Candidate photo'}
                  className={`w-24 h-24 rounded-xl object-cover border-2 ${theme.border} bg-white`}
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
                <ul className="space-y-1 text-[0.9em]">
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

          {/* Main Content */}
          <div className="sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6 space-y-4">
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
        <div className="p-5 sm:p-7 print:p-0 space-y-3">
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
    </div>
  );
}
