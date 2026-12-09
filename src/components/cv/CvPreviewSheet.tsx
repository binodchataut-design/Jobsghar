import React from 'react';
import { Phone, Mail, MapPin, Globe } from 'lucide-react';
import {
  DEFAULT_CV_SECTION_ORDER,
  type CvAccentId,
  type CvDocumentData,
  type CvGovernmentAddress,
  type CvLanguageItem,
} from '../../types/cv';
import { deriveCvColorTokens } from '../../lib/cvColor';
import {
  getCvTemplateDef,
  resolveCvAccentHex,
  type CvTemplateStyle,
} from '../../lib/cvTemplates';
import {
  getCvFontOption,
  resolveCvFontFamilyId,
  resolveCvFontSizePt,
} from '../../lib/cvFonts';
import {
  HeaderBand,
  SidebarLeft,
  SidebarRight,
  SingleColumn,
  Timeline,
} from './CvLayouts';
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
    bg: 'bg-[#2F73BF]',
    softBg: 'bg-[#EDF5FD]',
    border: 'border-[#2F73BF]',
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

function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function getBodyFontAndLine(text: string): string {
  return containsDevanagari(text)
    ? 'font-nepali cv-nepali-run leading-[1.58]'
    : 'leading-[1.52]';
}

function getHeadingFontAndLine(text: string, fallbackDevanagari = false): string {
  return containsDevanagari(text) || fallbackDevanagari
    ? 'font-nepali cv-nepali-run leading-[1.4]'
    : 'font-heading leading-[1.4]';
}

function firstGrapheme(word: string): string {
  if (!word) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
      for (const part of seg.segment(word)) {
        if (part.segment) return part.segment;
      }
    } catch {
      // Fall back below
    }
  }
  const match = word.match(/^(\P{M}\p{M}*)/u);
  return match ? match[1] : Array.from(word)[0] || '';
}

function getInitials(fullName: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'CV';
  const first = firstGrapheme(words[0]);
  if (words.length === 1) {
    return containsDevanagari(first) ? first : first.toUpperCase();
  }
  const last = firstGrapheme(words[words.length - 1]);
  const combined = `${first}${last}`;
  return containsDevanagari(combined) ? combined : combined.toUpperCase();
}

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
    <div className={compact ? 'space-y-1.5 overflow-visible' : 'space-y-2 overflow-visible'}>
      {blocks.map((block, idx) =>
        block.type === 'ul' ? (
          <ul
            key={idx}
            className={`list-disc pl-5 space-y-1 text-left [overflow-wrap:anywhere] overflow-visible ${
              block.items.some(containsDevanagari)
                ? 'font-nepali leading-[1.58]'
                : 'leading-[1.52]'
            }`}
          >
            {block.items.map((item, i) => (
              <li key={i} className="pb-[2px] break-inside-avoid">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p
            key={idx}
            className={`cv-prose-justify pb-[2px] overflow-visible ${getBodyFontAndLine(block.text)}`}
          >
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
  decorativePreview = false,
}: {
  cv: CvDocumentData;
  forExport?: boolean;
  decorativePreview?: boolean;
}) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const Heading2Tag = decorativePreview ? 'div' : 'h2';
  const Heading3Tag = decorativePreview ? 'div' : 'h3';
  const theme = ACCENT_THEMES[cv.accentColor] || ACCENT_THEMES['deep-blue'];
  const templateDef = getCvTemplateDef(cv.template);
  const tokens = deriveCvColorTokens(resolveCvAccentHex(cv));
  const hasCustomClassicColor = cv.template === 'classic' && Boolean(cv.accentHex);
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
      (templateDef.group === 'government' && hasGovSpecificContent)
  );

  const basePt = resolveCvFontSizePt(cv);
  const fontFamilyId = resolveCvFontFamilyId(cv);
  const fontOpt = getCvFontOption(fontFamilyId);
  const hasCustomFont = fontFamilyId !== 'template-default';

  const spacingClass =
    cv.lineSpacing === 'compact'
      ? 'leading-[1.42] cv-spacing-compact'
      : cv.lineSpacing === 'relaxed'
        ? 'leading-[1.72] cv-spacing-relaxed'
        : 'leading-[1.55]';
  const baseSizeClass = spacingClass;

  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );

  const renderSummaryBlocks = (summaryText: string) => {
    const paragraphs = summaryText
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    return (
      <div className="space-y-2 overflow-visible">
        {paragraphs.map((para, idx) => (
          <p
            key={idx}
            className={`cv-prose-justify pb-[2px] overflow-visible ${getBodyFontAndLine(para)}`}
          >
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
    styleOverride?: CvTemplateStyle;
    timelineMode?: boolean;
    summaryHeading?: string;
  } = {}) => {
    const isClassic = Boolean(options.classicBlack);
    const isCompact = Boolean(options.compact);
    const useClassicBlack = isClassic && !hasCustomClassicColor;
    const styleOv = options.styleOverride;
    const headingFontCls =
      styleOv?.headingFont === 'serif'
        ? 'font-serif'
        : styleOv?.headingFont === 'inter'
          ? 'font-sans'
          : 'font-heading';

    let headingClass = useClassicBlack
      ? 'font-heading text-[1.1em] leading-[1.4] font-bold uppercase tracking-wide text-[#000000] border-b border-[#000000] pb-1 mb-2.5 break-after-avoid'
      : `${headingFontCls} ${
          isCompact ? 'text-[0.95em] mb-2' : 'text-[1.1em] mb-2.5'
        } leading-[1.4] font-bold uppercase tracking-wide border-b pb-1 break-after-avoid`;
    let headingStyle: React.CSSProperties | undefined = useClassicBlack
      ? undefined
      : { color: tokens.readableAccent, borderColor: tokens.rule };

    if (!useClassicBlack && styleOv) {
      if (styleOv.sectionHeadingStyle === 'left-bar') {
        headingClass = `${headingFontCls} ${
          isCompact ? 'text-[0.95em] mb-2' : 'text-[1.1em] mb-2.5'
        } leading-[1.4] font-bold uppercase tracking-wide border-l-4 pl-2.5 py-0.5 break-after-avoid`;
        headingStyle = { color: tokens.readableAccent, borderColor: tokens.accent };
      } else if (styleOv.sectionHeadingStyle === 'filled-chip') {
        headingClass = `${headingFontCls} inline-block ${
          isCompact ? 'text-[0.9em] mb-2' : 'text-[0.95em] mb-2.5'
        } leading-[1.4] font-bold uppercase tracking-wide px-3 py-1 rounded-full break-after-avoid`;
        headingStyle = { backgroundColor: tokens.softTint, color: tokens.readableAccent };
      } else if (styleOv.sectionHeadingStyle === 'small-caps') {
        headingClass = `${headingFontCls} text-[0.88em] mb-2.5 leading-[1.4] font-bold uppercase tracking-widest border-b pb-1 break-after-avoid`;
        headingStyle = { color: '#111827', borderColor: tokens.rule };
      }
    }

    const sectionSpacing = isCompact ? 'space-y-3.5' : 'space-y-4';
    const itemSpacing = isCompact ? 'space-y-2.5' : 'space-y-3';

    const baseOrder: string[] = [...(templateDef.defaultSectionOrder || DEFAULT_CV_SECTION_ORDER)];
    const customOrder =
      !options.omitSidebarSections && Array.isArray(cv.sectionOrder) ? cv.sectionOrder : [];
    const orderedKeys = [
      ...customOrder.filter((k) => baseOrder.includes(k)),
      ...baseOrder.filter((k) => !customOrder.includes(k)),
    ];

    const renderSectionByKey = (key: string): React.ReactNode => {
      switch (key) {
        case 'summary':
          return cv.summary.trim() ? (
            <section key="summary" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>
                {options.summaryHeading || 'Professional Summary'}
              </Heading2Tag>
              {renderSummaryBlocks(cv.summary.trim())}
            </section>
          ) : null;

        case 'experience':
          return validExperiences.length > 0 ? (
            <section key="experience" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>
                Work Experience
              </Heading2Tag>
              <div
                className={
                  options.timelineMode
                    ? 'space-y-3.5 pl-4 ml-1.5 border-l-2'
                    : itemSpacing
                }
                style={options.timelineMode ? { borderColor: tokens.rule } : undefined}
              >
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
                  const orgLine = [exp.organization.trim(), exp.location.trim()]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <div
                      key={exp.id}
                      className={`break-inside-avoid overflow-visible ${
                        options.timelineMode ? 'relative' : ''
                      }`}
                    >
                      {options.timelineMode && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white"
                          style={{ backgroundColor: tokens.accent }}
                        />
                      )}
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-[2px]">
                        <Heading3Tag
                          className={`font-bold text-[#111827] pb-[2px] ${getHeadingFontAndLine(
                            exp.jobTitle
                          )}`}
                        >
                          {exp.jobTitle.trim() || 'Role'}
                        </Heading3Tag>
                        {dateRange && (
                          <span className="text-[0.95em] leading-[1.45] text-[#4B5563] tabular-nums pb-[2px]">
                            {dateRange}
                          </span>
                        )}
                      </div>
                      {orgLine && (
                        <p
                          className={`text-[0.95em] font-medium pb-[2px] ${getBodyFontAndLine(
                            orgLine
                          )} ${useClassicBlack ? 'text-[#374151]' : ''} mb-1`}
                          style={useClassicBlack ? undefined : { color: tokens.readableAccent }}
                        >
                          {orgLine}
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
          ) : null;

        case 'education':
          return validEducation.length > 0 ? (
            <section key="education" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>
                Education
              </Heading2Tag>
              <div
                className={
                  options.timelineMode
                    ? 'space-y-2.5 pl-4 ml-1.5 border-l-2'
                    : isCompact
                      ? 'space-y-2'
                      : 'space-y-2.5'
                }
                style={options.timelineMode ? { borderColor: tokens.rule } : undefined}
              >
                {validEducation.map((edu) => {
                  const years = [edu.startYear.trim(), edu.endYear.trim()]
                    .filter(Boolean)
                    .join(' – ');
                  const subLine = [edu.institution.trim(), edu.faculty?.trim(), edu.grade.trim()]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <div
                      key={edu.id}
                      className={`break-inside-avoid overflow-visible ${
                        options.timelineMode ? 'relative' : ''
                      }`}
                    >
                      {options.timelineMode && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white"
                          style={{ backgroundColor: tokens.accent }}
                        />
                      )}
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-[2px]">
                        <Heading3Tag
                          className={`font-semibold text-[#111827] pb-[2px] ${getHeadingFontAndLine(
                            edu.degree
                          )}`}
                        >
                          {edu.degree.trim() || 'Qualification'}
                        </Heading3Tag>
                        {years && (
                          <span className="text-[0.95em] leading-[1.45] text-[#4B5563] tabular-nums pb-[2px]">
                            {years}
                          </span>
                        )}
                      </div>
                      {subLine && (
                        <p
                          className={`text-[0.95em] text-[#4B5563] pb-[2px] ${getBodyFontAndLine(
                            subLine
                          )}`}
                        >
                          {subLine}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null;

        case 'skills':
          return !options.omitSidebarSections && validSkills.length > 0 ? (
            <section key="skills" className="break-inside-avoid overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>
                Skills
              </Heading2Tag>
              {isClassic || isCompact ? (
                <p className={`pb-[2px] ${getBodyFontAndLine(validSkills.join(' · '))}`}>
                  {validSkills.join(' · ')}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 pb-[2px]">
                  {validSkills.map((skill, i) => (
                    <span
                      key={`${skill}-${i}`}
                      className={`inline-block px-2.5 py-[3px] pb-[4px] rounded text-[0.95em] font-medium ${getBodyFontAndLine(
                        skill
                      )}`}
                      style={{ backgroundColor: tokens.softTint, color: tokens.readableAccent }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </section>
          ) : null;

        case 'languages':
          return !options.omitSidebarSections && validLanguages.length > 0 ? (
            <section key="languages" className="break-inside-avoid overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>Languages</Heading2Tag>
              <p
                className={`pb-[2px] ${getBodyFontAndLine(
                  validLanguages.map((l) => l.name).join(' ')
                )}`}
              >
                {validLanguages.map((l) => `${l.name.trim()} (${l.level})`).join(' · ')}
              </p>
            </section>
          ) : null;

        case 'trainings':
          return validTrainings.length > 0 ? (
            <section key="trainings" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>Training &amp; Certifications</Heading2Tag>
              <div className={isCompact ? 'space-y-1.5' : 'space-y-2'}>
                {validTrainings.map((t) => {
                  const notesLine = [t.provider.trim(), t.notes.trim()]
                    .filter(Boolean)
                    .join(' — ');
                  return (
                    <div key={t.id} className="break-inside-avoid overflow-visible">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 pb-[2px]">
                        <span
                          className={`font-semibold text-[#111827] pb-[2px] ${getBodyFontAndLine(
                            t.title
                          )}`}
                        >
                          {t.title.trim()}
                        </span>
                        {(t.duration?.trim() || t.year.trim()) && (
                          <span className="text-[0.95em] leading-[1.45] text-[#4B5563] tabular-nums pb-[2px]">
                            {t.duration?.trim() || t.year.trim()}
                          </span>
                        )}
                      </div>
                      {notesLine && (
                        <p
                          className={`text-[0.95em] text-[#4B5563] pb-[2px] ${getBodyFontAndLine(
                            notesLine
                          )}`}
                        >
                          {notesLine}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null;

        case 'projects':
          return validProjects.length > 0 ? (
            <section key="projects" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>Projects</Heading2Tag>
              <div className={isCompact ? 'space-y-2' : 'space-y-2.5'}>
                {validProjects.map((pr) => (
                  <div key={pr.id} className="break-inside-avoid overflow-visible">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 pb-[2px]">
                      <span
                        className={`font-semibold text-[#111827] pb-[2px] ${getBodyFontAndLine(
                          pr.name
                        )}`}
                      >
                        {pr.name.trim()}
                      </span>
                      {pr.roleOrYear.trim() && (
                        <span className="text-[0.95em] leading-[1.45] text-[#4B5563] pb-[2px]">
                          {pr.roleOrYear.trim()}
                        </span>
                      )}
                    </div>
                    {pr.url.trim() && (
                      <p className="text-[0.95em] leading-[1.5] text-[#4B5563] break-all pb-[2px]">
                        {pr.url.trim()}
                      </p>
                    )}
                    {pr.description.trim() && (
                      <CvDescriptionText text={pr.description.trim()} compact={isCompact} />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null;

        case 'volunteering':
          return validVolunteering.length > 0 ? (
            <section key="volunteering" className="overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>Volunteering &amp; Achievements</Heading2Tag>
              <div className={isCompact ? 'space-y-2' : 'space-y-2.5'}>
                {validVolunteering.map((v) => (
                  <div key={v.id} className="break-inside-avoid overflow-visible">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 pb-[2px]">
                      <span
                        className={`font-semibold text-[#111827] pb-[2px] ${getBodyFontAndLine(
                          v.title
                        )}`}
                      >
                        {v.title.trim()}
                      </span>
                      {v.year.trim() && (
                        <span className="text-[0.95em] leading-[1.45] text-[#4B5563] tabular-nums pb-[2px]">
                          {v.year.trim()}
                        </span>
                      )}
                    </div>
                    {v.organization.trim() && (
                      <p
                        className={`text-[0.95em] text-[#4B5563] pb-[2px] ${getBodyFontAndLine(
                          v.organization
                        )}`}
                      >
                        {v.organization.trim()}
                      </p>
                    )}
                    {v.description.trim() && (
                      <CvDescriptionText text={v.description.trim()} compact={isCompact} />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null;

        case 'references':
          return showReferencesSection ? (
            <section key="references" className="break-inside-avoid overflow-visible">
              <Heading2Tag className={headingClass} style={headingStyle}>References</Heading2Tag>
              {cv.referencesAvailableOnRequest ? (
                <p className="text-[#374151] leading-[1.5] pb-[2px]">
                  References available on request.
                </p>
              ) : (
                <div
                  className={`grid gap-3.5 overflow-visible ${
                    forExport ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {validReferences.map((r) => {
                    const roleOrg = [r.title.trim(), r.organization.trim()]
                      .filter(Boolean)
                      .join(', ');
                    const contact = [r.phone.trim(), r.email.trim()].filter(Boolean).join(' · ');
                    return (
                      <div key={r.id} className="break-inside-avoid overflow-visible">
                        <p
                          className={`font-semibold text-[#111827] pb-[2px] ${getBodyFontAndLine(
                            r.name
                          )}`}
                        >
                          {r.name.trim()}
                        </p>
                        {roleOrg && (
                          <p
                            className={`text-[0.95em] text-[#4B5563] pb-[2px] ${getBodyFontAndLine(
                              roleOrg
                            )}`}
                          >
                            {roleOrg}
                          </p>
                        )}
                        {contact && (
                          <p className="text-[0.95em] leading-[1.5] text-[#4B5563] break-all pb-[2px]">
                            {contact}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null;

        default:
          return null;
      }
    };

    return (
      <div className={`${sectionSpacing} overflow-visible`}>
        {orderedKeys.map((key) => renderSectionByKey(key))}
      </div>
    );
  };

  if (!hasAnyContent && cv.template !== 'loksewa') {
    return (
      <div
        id={decorativePreview ? undefined : 'cv-print-sheet'}
        className="w-full min-h-[640px] sm:min-h-[820px] bg-white rounded-xl border border-[#DCE8F6] shadow-[0_8px_28px_rgba(30,78,140,0.08)] p-8 flex flex-col items-center justify-center text-center space-y-3"
      >
        <p className="font-heading text-lg font-bold text-[#1E4E8C] leading-[1.4]">
          Your live A4 CV preview
        </p>
        <p className="text-sm text-[#5B6B7E] max-w-sm leading-relaxed">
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

  const lokCell = 'border border-[#000000] px-2 py-[4px] leading-[1.52] align-top';
  const lokHeadCell =
    'border border-[#000000] px-2 py-[4px] leading-[1.45] text-left font-bold font-nepali';

  const sheetStyle: React.CSSProperties = {
    ['--cv-base-pt' as string]: String(basePt),
    fontSize: `${(basePt * 1.3333).toFixed(2)}px`,
    ...(hasCustomFont
      ? {
          ['--cv-font-body' as string]: fontOpt.cssBodyStack,
          ['--cv-font-heading' as string]: fontOpt.cssHeadingStack,
          fontFamily: fontOpt.cssBodyStack,
        }
      : {}),
  };

  return (
    <div
      id={decorativePreview ? undefined : 'cv-print-sheet'}
      data-cv-custom-font={hasCustomFont ? '1' : undefined}
      style={sheetStyle}
      className={`cv-sheet-print ${hasCustomFont ? '' : 'font-nepali'} w-full ${
        forExport ? 'min-h-0' : 'min-h-[700px] sm:min-h-[900px]'
      } bg-[#FFFFFF] text-[#1F2A37] overflow-visible ${sheetBorderClass} ${baseSizeClass}`}
    >
      {/* TEMPLATE 1: CLASSIC (Black & White Single Column, or custom accent if chosen) */}
      {cv.template === 'classic' && (
        <div className={forExport ? 'p-0 space-y-5 overflow-visible' : 'p-6 sm:p-9 print:p-0 space-y-5 overflow-visible'}>
          <header
            className="border-b-2 pb-4 flex items-start justify-between gap-4 overflow-visible"
            style={{ borderColor: hasCustomClassicColor ? tokens.readableAccent : '#000000' }}
          >
            <div className="space-y-1.5 min-w-0 pb-[2px] overflow-visible">
              <Heading1Tag
                className={`text-[2em] [overflow-wrap:anywhere] font-bold pb-[2px] ${getHeadingFontAndLine(
                  p.fullName
                )}`}
                style={{ color: hasCustomClassicColor ? tokens.readableAccent : '#000000' }}
              >
                {p.fullName.trim() || 'Your Full Name'}
              </Heading1Tag>
              {p.headline.trim() && (
                <p
                  className={`text-[1.08em] font-medium text-[#374151] pb-[2px] ${getBodyFontAndLine(
                    p.headline
                  )}`}
                >
                  {p.headline.trim()}
                </p>
              )}
              {contactItems.length > 0 && (
                <p className="text-[0.95em] leading-[1.52] text-[#374151] pt-0.5 pb-[2px] [overflow-wrap:anywhere]">
                  {contactItems.join(' | ')}
                </p>
              )}
              {showExtras && (
                <p className="text-[0.95em] leading-[1.5] text-[#4B5563] pb-[2px]">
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
          className={`grid overflow-visible ${
            forExport
              ? `grid-cols-12 ${decorativePreview ? 'min-h-[1033px]' : 'min-h-0'}`
              : 'grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0'
          }`}
        >
          <aside
            className={`${
              forExport
                ? 'col-span-4 min-w-0 p-5 border-r'
                : 'sm:col-span-4 print:col-span-4 min-w-0 p-5 sm:p-6 print:p-5 border-b sm:border-b-0 sm:border-r print:border-r'
            } space-y-5 overflow-visible`}
            style={{ backgroundColor: tokens.softTint, borderColor: tokens.rule }}
          >
            {showPhoto && (
              <div className="flex justify-center sm:justify-start pb-[2px]">
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Candidate photo'}
                  className="w-24 h-24 rounded-xl object-cover border-2 bg-[#FFFFFF]"
                  style={{ borderColor: tokens.accent }}
                />
              </div>
            )}

            {contactItems.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.95em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{ color: tokens.readableAccent, borderColor: tokens.rule }}
                >
                  Contact
                </Heading2Tag>
                <div className="space-y-2 text-[0.95em] leading-[1.5] text-[#1F2A37] [overflow-wrap:anywhere] overflow-visible">
                  {p.phone.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Phone
                        className="w-3.5 h-3.5 shrink-0 mt-1"
                        style={{ color: tokens.readableAccent }}
                      />
                      <span className="pb-[2px]">{p.phone.trim()}</span>
                    </div>
                  )}
                  {p.email.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Mail
                        className="w-3.5 h-3.5 shrink-0 mt-1"
                        style={{ color: tokens.readableAccent }}
                      />
                      <span className="break-all pb-[2px]">{p.email.trim()}</span>
                    </div>
                  )}
                  {fullAddress && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <MapPin
                        className="w-3.5 h-3.5 shrink-0 mt-1"
                        style={{ color: tokens.readableAccent }}
                      />
                      <span className={`pb-[2px] ${getBodyFontAndLine(fullAddress)}`}>
                        {fullAddress}
                      </span>
                    </div>
                  )}
                  {p.portfolioUrl.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Globe
                        className="w-3.5 h-3.5 shrink-0 mt-1"
                        style={{ color: tokens.readableAccent }}
                      />
                      <span className="break-all pb-[2px]">{p.portfolioUrl.trim()}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {showExtras && (
              <section className="space-y-1.5 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.95em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{ color: tokens.readableAccent, borderColor: tokens.rule }}
                >
                  Personal
                </Heading2Tag>
                {p.dateOfBirth.trim() && (
                  <p className="text-[0.95em] leading-[1.5] pb-[2px]">
                    <span className="font-semibold">DOB:</span> {p.dateOfBirth.trim()}
                  </p>
                )}
                {p.nationality.trim() && (
                  <p className="text-[0.95em] leading-[1.5] pb-[2px]">
                    <span className="font-semibold">Nationality:</span> {p.nationality.trim()}
                  </p>
                )}
              </section>
            )}

            {validSkills.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.95em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{ color: tokens.readableAccent, borderColor: tokens.rule }}
                >
                  Skills
                </Heading2Tag>
                <ul className="space-y-1 text-[0.95em] text-left overflow-visible">
                  {validSkills.map((skill, idx) => (
                    <li
                      key={`${skill}-${idx}`}
                      className={`pb-[2px] ${getBodyFontAndLine(skill)}`}
                    >
                      • {skill}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {validLanguages.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.95em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{ color: tokens.readableAccent, borderColor: tokens.rule }}
                >
                  Languages
                </Heading2Tag>
                <div className="space-y-1 text-[0.95em] leading-[1.5] overflow-visible">
                  {validLanguages.map((lang) => (
                    <div key={lang.id} className="flex justify-between gap-2 pb-[2px]">
                      <span className={`font-medium ${getBodyFontAndLine(lang.name)}`}>
                        {lang.name.trim()}
                      </span>
                      <span className="text-[#4B5563] text-[0.95em]">{lang.level}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>

          <div
            className={`${
              forExport ? 'col-span-8 min-w-0 p-6' : 'sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6'
            } space-y-4 overflow-visible`}
          >
            <header
              className="border-b-2 pb-3 overflow-visible"
              style={{ borderColor: tokens.accent }}
            >
              <Heading1Tag
                className={`text-[2em] [overflow-wrap:anywhere] font-bold pb-[2px] ${getHeadingFontAndLine(p.fullName)}`}
                style={{ color: tokens.readableAccent }}
              >
                {p.fullName.trim() || 'Your Full Name'}
              </Heading1Tag>
              {p.headline.trim() && (
                <p
                  className={`text-[1.08em] font-medium text-[#374151] mt-1 pb-[2px] ${getBodyFontAndLine(
                    p.headline
                  )}`}
                >
                  {p.headline.trim()}
                </p>
              )}
            </header>

            {renderMainSections({ omitSidebarSections: true })}
          </div>
        </div>
      )}

      {/* TEMPLATE 2B: MODERN PHOTO (Two-Column Accent Sidebar with Round Photo or Initials) */}
      {cv.template === 'modern-photo' && (
        <div
          className={`grid overflow-visible ${
            forExport
              ? `grid-cols-12 ${decorativePreview ? 'min-h-[1033px]' : 'min-h-0'}`
              : 'grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0'
          }`}
        >
          <aside
            className={`${
              forExport
                ? 'col-span-4 min-w-0 p-5'
                : 'sm:col-span-4 print:col-span-4 min-w-0 p-5 sm:p-6 print:p-5'
            } space-y-5 overflow-visible [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}
            style={{ backgroundColor: tokens.accent, color: tokens.textOnAccent }}
          >
            {/* Round photo when provided, or crisp typographic initials (never an empty circle) */}
            <div className="flex justify-center pb-1">
              {showPhoto ? (
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Candidate photo'}
                  className="w-24 h-24 rounded-full object-cover border-[3px] border-white/85 bg-white shadow-xs"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/15 border border-white/30 text-[20px] leading-none font-bold ${getHeadingFontAndLine(
                    p.fullName
                  )}`}
                  style={{ color: tokens.textOnAccent }}
                >
                  {getInitials(p.fullName)}
                </div>
              )}
            </div>

            {contactItems.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{
                    color: tokens.textOnAccent,
                    borderColor:
                      tokens.textOnAccent === '#FFFFFF'
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(31,42,55,0.2)',
                  }}
                >
                  Contact
                </Heading2Tag>
                <div
                  className="space-y-2 text-[0.9em] leading-[1.52] [overflow-wrap:anywhere] overflow-visible"
                  style={{ color: tokens.textOnAccent, opacity: 0.94 }}
                >
                  {p.phone.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Phone className="w-3.5 h-3.5 shrink-0 mt-1" style={{ opacity: 0.85 }} />
                      <span className="pb-[2px]">{p.phone.trim()}</span>
                    </div>
                  )}
                  {p.email.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Mail className="w-3.5 h-3.5 shrink-0 mt-1" style={{ opacity: 0.85 }} />
                      <span className="break-all pb-[2px]">{p.email.trim()}</span>
                    </div>
                  )}
                  {fullAddress && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-1" style={{ opacity: 0.85 }} />
                      <span className={`pb-[2px] ${getBodyFontAndLine(fullAddress)}`}>
                        {fullAddress}
                      </span>
                    </div>
                  )}
                  {p.portfolioUrl.trim() && (
                    <div className="flex items-start gap-2 pb-[2px]">
                      <Globe className="w-3.5 h-3.5 shrink-0 mt-1" style={{ opacity: 0.85 }} />
                      <span className="break-all pb-[2px]">{p.portfolioUrl.trim()}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {showExtras && (
              <section className="space-y-1.5 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{
                    color: tokens.textOnAccent,
                    borderColor:
                      tokens.textOnAccent === '#FFFFFF'
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(31,42,55,0.2)',
                  }}
                >
                  Personal
                </Heading2Tag>
                {p.dateOfBirth.trim() && (
                  <p className="text-[0.9em] leading-[1.52] pb-[2px]">
                    <span className="font-semibold">DOB:</span> {p.dateOfBirth.trim()}
                  </p>
                )}
                {p.nationality.trim() && (
                  <p className="text-[0.9em] leading-[1.52] pb-[2px]">
                    <span className="font-semibold">Nationality:</span> {p.nationality.trim()}
                  </p>
                )}
              </section>
            )}

            {validSkills.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{
                    color: tokens.textOnAccent,
                    borderColor:
                      tokens.textOnAccent === '#FFFFFF'
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(31,42,55,0.2)',
                  }}
                >
                  Skills
                </Heading2Tag>
                <ul className="space-y-1.5 text-[0.9em] text-left overflow-visible">
                  {validSkills.map((skill, idx) => (
                    <li
                      key={`${skill}-${idx}`}
                      className={`pb-[2px] flex items-start gap-1.5 ${getBodyFontAndLine(skill)}`}
                    >
                      <span aria-hidden="true" className="shrink-0" style={{ opacity: 0.75 }}>
                        •
                      </span>
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {validLanguages.length > 0 && (
              <section className="space-y-2 break-inside-avoid overflow-visible">
                <Heading2Tag
                  className="font-heading text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide border-b pb-1"
                  style={{
                    color: tokens.textOnAccent,
                    borderColor:
                      tokens.textOnAccent === '#FFFFFF'
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(31,42,55,0.2)',
                  }}
                >
                  Languages
                </Heading2Tag>
                <div className="space-y-1.5 text-[0.9em] leading-[1.52] overflow-visible">
                  {validLanguages.map((lang) => (
                    <div key={lang.id} className="flex justify-between gap-2 pb-[2px]">
                      <span className={`font-medium ${getBodyFontAndLine(lang.name)}`}>
                        {lang.name.trim()}
                      </span>
                      <span className="text-[0.88em] shrink-0" style={{ opacity: 0.85 }}>
                        {lang.level}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>

          <div
            className={`${
              forExport ? 'col-span-8 min-w-0 p-6' : 'sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6'
            } bg-white space-y-4 overflow-visible`}
          >
            <header
              className="border-b-2 pb-3.5 overflow-visible"
              style={{ borderColor: tokens.rule }}
            >
              <Heading1Tag
                className={`text-[2em] [overflow-wrap:anywhere] font-bold pb-[2px] ${getHeadingFontAndLine(p.fullName)}`}
                style={{ color: tokens.readableAccent }}
              >
                {p.fullName.trim() || 'Your Full Name'}
              </Heading1Tag>
              {p.headline.trim() && (
                <p
                  className={`text-[1.08em] font-medium text-[#374151] mt-1 pb-[2px] ${getBodyFontAndLine(
                    p.headline
                  )}`}
                >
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
        <div
          className={
            forExport
              ? 'p-0 space-y-3.5 overflow-visible'
              : 'p-5 sm:p-7 print:p-0 space-y-3.5 overflow-visible'
          }
        >
          <header
            className="border-b-2 pb-3 flex items-center justify-between gap-4 overflow-visible"
            style={{ borderColor: tokens.accent }}
          >
            <div className="space-y-1 min-w-0 pb-[2px] overflow-visible">
              <div className="flex flex-wrap items-baseline gap-x-2.5 pb-[2px]">
                <Heading1Tag
                  className={`text-[1.75em] [overflow-wrap:anywhere] font-bold pb-[2px] ${getHeadingFontAndLine(p.fullName)}`}
                  style={{ color: tokens.readableAccent }}
                >
                  {p.fullName.trim() || 'Your Full Name'}
                </Heading1Tag>
                {p.headline.trim() && (
                  <span
                    className={`text-[1.1em] font-semibold text-[#374151] pb-[2px] ${getBodyFontAndLine(
                      p.headline
                    )}`}
                  >
                    — {p.headline.trim()}
                  </span>
                )}
              </div>
              {contactItems.length > 0 && (
                <p className="text-[0.95em] leading-[1.5] text-[#4B5563] [overflow-wrap:anywhere] pb-[2px]">
                  {contactItems.join(' · ')}
                </p>
              )}
              {showExtras && (
                <p className="text-[0.95em] leading-[1.5] text-[#4B5563] pb-[2px]">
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

      {/* TEMPLATE 4 & 4B: NEPAL GOVERNMENT (LOKSEWA / GOVT-TABLE - Formal B&W Bilingual Tables) */}
      {(cv.template === 'loksewa' || cv.template === 'govt-table') && (
        <div
          className={`${
            forExport
              ? 'p-0 space-y-4 overflow-visible'
              : 'p-5 sm:p-8 print:p-0 space-y-4 overflow-visible'
          } text-[#000000] bg-[#FFFFFF] font-nepali`}
        >
          {/* Bilingual Document Title + Passport Photo Box (No format disclaimer notice) */}
          <div className="flex items-start justify-between gap-4 border-b-2 border-[#000000] pb-3.5 overflow-visible">
            <div className="space-y-1.5 flex-1 min-w-0 pb-[2px] overflow-visible">
              <Heading1Tag className="font-nepali text-[1.45em] [overflow-wrap:anywhere] font-bold text-[#000000] leading-[1.4] pb-[2px]">
                {cv.template === 'govt-table'
                  ? 'व्यक्तिगत विवरण / Formal Bio-Data'
                  : 'वैयक्तिक विवरण / Curriculum Vitae'}
              </Heading1Tag>
              {(gov.fullNameNepali.trim() || p.fullName.trim()) && (
                <p className="font-nepali text-[1.08em] font-bold text-[#000000] leading-[1.5] pb-[2px]">
                  {[gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ')}
                </p>
              )}
              {p.headline.trim() && (
                <p className="font-nepali text-[1.1em] text-[#111827] leading-[1.52] pb-[2px]">
                  <span className="font-semibold">आवेदित पद / Post Applied:</span>{' '}
                  {p.headline.trim()}
                </p>
              )}
            </div>

            {/* Passport-size photo box (3.5cm x 4.5cm proportion) */}
            <div className="w-[105px] h-[135px] border border-[#000000] flex items-center justify-center text-center p-1.5 shrink-0 bg-[#FFFFFF]">
              {showPhoto ? (
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Passport photo'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-nepali cv-nepali-run text-[11px] leading-[1.4] text-[#4B5563] pb-[2px]">
                  पासपोर्ट साइज फोटो
                  <br />
                  Passport Photo
                </span>
              )}
            </div>
          </div>

          {/* 1. Personal & Citizenship Details Table */}
          <section className="break-inside-avoid overflow-visible">
            <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
              १. व्यक्तिगत विवरण / Personal Details
            </Heading2Tag>
            <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
              <tbody>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold w-[36%]`}>
                    पूरा नाम (नेपाली / English)
                  </td>
                  <td className={lokCell} colSpan={3}>
                    {[gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ') || '—'}
                  </td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>लिङ्ग / Gender</td>
                  <td className={`${lokCell} w-[20%]`}>{gov.gender || '—'}</td>
                  <td className={`${lokCell} font-semibold w-[22%]`}>
                    वैवाहिक स्थिति / Marital Status
                  </td>
                  <td className={lokCell}>{gov.maritalStatus || '—'}</td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>
                    जन्म मिति / Date of Birth (BS &amp; AD)
                  </td>
                  <td className={`${lokCell} tabular-nums`} colSpan={3}>
                    {dobCombined || '—'}
                  </td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>
                    नागरिकता नं. / Citizenship No.
                  </td>
                  <td className={`${lokCell} tabular-nums`}>
                    {gov.citizenshipNumber.trim() || '—'}
                  </td>
                  <td className={`${lokCell} font-semibold`}>
                    जारी जिल्ला / Issuing District
                  </td>
                  <td className={lokCell}>{gov.citizenshipDistrict.trim() || '—'}</td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>
                    नागरिकता जारी मिति / Issue Date
                  </td>
                  <td className={`${lokCell} tabular-nums`}>{citIssueCombined || '—'}</td>
                  <td className={`${lokCell} font-semibold`}>राष्ट्रियता / Nationality</td>
                  <td className={lokCell}>{p.nationality.trim() || 'Nepali'}</td>
                </tr>
                {gov.showInclusionFields && (
                  <tr className="break-inside-avoid">
                    <td className={`${lokCell} font-semibold`}>
                      समावेशी समूह / Inclusion Group
                    </td>
                    <td className={lokCell}>{gov.inclusionGroup.trim() || '—'}</td>
                    <td className={`${lokCell} font-semibold`}>
                      अपाङ्गता / Disability Status
                    </td>
                    <td className={lokCell}>{gov.disabilityStatus.trim() || '—'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>

          {/* 2. Family Details */}
          <section className="break-inside-avoid overflow-visible">
            <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
              २. पारिवारिक विवरण / Family Details
            </Heading2Tag>
            <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
              <tbody>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold w-[28%]`}>
                    बुबाको नाम / Father&apos;s Name
                  </td>
                  <td className={`${lokCell} w-[22%]`}>{gov.fatherName.trim() || '—'}</td>
                  <td className={`${lokCell} font-semibold w-[28%]`}>
                    आमाको नाम / Mother&apos;s Name
                  </td>
                  <td className={lokCell}>{gov.motherName.trim() || '—'}</td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>
                    बाजेको नाम / Grandfather&apos;s Name
                  </td>
                  <td className={lokCell}>{gov.grandfatherName.trim() || '—'}</td>
                  <td className={`${lokCell} font-semibold`}>
                    पति/पत्नी / Spouse (Optional)
                  </td>
                  <td className={lokCell}>{gov.spouseName.trim() || '—'}</td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 3. Address & Contact Details */}
          <section className="break-inside-avoid overflow-visible">
            <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
              ३. ठेगाना तथा सम्पर्क विवरण / Address &amp; Contact Details
            </Heading2Tag>
            <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
              <tbody>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold w-[32%]`}>
                    स्थायी ठेगाना / Permanent Address
                  </td>
                  <td className={lokCell} colSpan={3}>
                    {permAddressText || '—'}
                  </td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>
                    अस्थायी ठेगाना / Temporary Address
                  </td>
                  <td className={lokCell} colSpan={3}>
                    {tempAddressText || '—'}
                  </td>
                </tr>
                <tr className="break-inside-avoid">
                  <td className={`${lokCell} font-semibold`}>मोबाइल नं. / Mobile No.</td>
                  <td className={`${lokCell} tabular-nums`}>{p.phone.trim() || '—'}</td>
                  <td className={`${lokCell} font-semibold w-[18%]`}>इमेल / Email</td>
                  <td className={`${lokCell} break-all`}>{p.email.trim() || '—'}</td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 4. Educational Qualifications Table */}
          {validEducation.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                ४. शैक्षिक योग्यता / Educational Qualifications
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
                <thead>
                  <tr className="bg-[#F9FAFB] break-inside-avoid">
                    <th className={lokHeadCell}>तह / Level</th>
                    <th className={lokHeadCell}>संस्था वा बोर्ड / Institution / Board</th>
                    <th className={lokHeadCell}>संकाय/विषय / Faculty</th>
                    <th className={lokHeadCell}>उत्तीर्ण वर्ष / Year</th>
                    <th className={lokHeadCell}>श्रेणी / % / GPA</th>
                  </tr>
                </thead>
                <tbody>
                  {validEducation.map((edu) => (
                    <tr key={edu.id} className="break-inside-avoid">
                      <td className={`${lokCell} font-medium`}>{edu.degree.trim() || '—'}</td>
                      <td className={lokCell}>{edu.institution.trim() || '—'}</td>
                      <td className={lokCell}>{edu.faculty?.trim() || '—'}</td>
                      <td className={`${lokCell} tabular-nums`}>
                        {edu.endYear.trim() || edu.startYear.trim() || '—'}
                      </td>
                      <td className={lokCell}>{edu.grade.trim() || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 5. Training Received Table */}
          {validTrainings.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                ५. प्राप्त तालिम / Training Received
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
                <thead>
                  <tr className="bg-[#F9FAFB] break-inside-avoid">
                    <th className={lokHeadCell}>तालिम दिने संस्था / Provider</th>
                    <th className={lokHeadCell}>विषय / Subject</th>
                    <th className={lokHeadCell}>अवधि / मिति / Duration &amp; Date</th>
                  </tr>
                </thead>
                <tbody>
                  {validTrainings.map((trn) => (
                    <tr key={trn.id} className="break-inside-avoid">
                      <td className={lokCell}>{trn.provider.trim() || '—'}</td>
                      <td className={`${lokCell} font-medium`}>{trn.title.trim() || '—'}</td>
                      <td className={`${lokCell} tabular-nums`}>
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
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                प्रदान गरिएको तालिम / Training Delivered
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
                <thead>
                  <tr className="bg-[#F9FAFB] break-inside-avoid">
                    <th className={lokHeadCell}>विषय / Subject</th>
                    <th className={lokHeadCell}>आयोजक संस्था / Organization</th>
                    <th className={lokHeadCell}>अवधि / मिति / Duration</th>
                    <th className={lokHeadCell}>स्थान / Location</th>
                  </tr>
                </thead>
                <tbody>
                  {gov.trainingsDelivered
                    .filter((t) => t.subject.trim() || t.organization.trim())
                    .map((item) => (
                      <tr key={item.id} className="break-inside-avoid">
                        <td className={`${lokCell} font-medium`}>{item.subject.trim() || '—'}</td>
                        <td className={lokCell}>{item.organization.trim() || '—'}</td>
                        <td className={lokCell}>{item.durationOrDate.trim() || '—'}</td>
                        <td className={lokCell}>{item.location.trim() || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 6. Work Experience Table */}
          {validExperiences.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                ६. कार्य अनुभव (पछिल्लो अनुभव सुरुमा) / Work Experience (Most Recent First)
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
                <thead>
                  <tr className="bg-[#F9FAFB] break-inside-avoid">
                    <th className={lokHeadCell}>अवधि (BS/AD)</th>
                    <th className={lokHeadCell}>कार्यालय / Organization</th>
                    <th className={lokHeadCell}>पद / Position</th>
                    <th className={lokHeadCell}>कार्यस्थल / Station</th>
                    <th className={lokHeadCell}>प्रकार / Type</th>
                    <th className={lokHeadCell}>मुख्य जिम्मेवारी / Brief Duties</th>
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
                        <td className={`${lokCell} tabular-nums`}>{dates || '—'}</td>
                        <td className={lokCell}>{exp.organization.trim() || '—'}</td>
                        <td className={`${lokCell} font-medium`}>{exp.jobTitle.trim() || '—'}</td>
                        <td className={lokCell}>{exp.location.trim() || '—'}</td>
                        <td className={lokCell}>{exp.employmentSector || 'Non-Government'}</td>
                        <td className={lokCell}>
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
            <section className="break-inside-avoid overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                ७. भाषिक ज्ञान / Language Skills
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.95em] leading-[1.52]">
                <thead>
                  <tr className="bg-[#F9FAFB] break-inside-avoid">
                    <th className={lokHeadCell}>भाषा / Language</th>
                    <th className={`${lokHeadCell} text-center`}>बोल्न / Speaking</th>
                    <th className={`${lokHeadCell} text-center`}>पढ्न / Reading</th>
                    <th className={`${lokHeadCell} text-center`}>लेख्न / Writing</th>
                  </tr>
                </thead>
                <tbody>
                  {validLanguages.map((lang) => (
                    <tr key={lang.id} className="break-inside-avoid">
                      <td className={`${lokCell} font-medium`}>{lang.name.trim()}</td>
                      <td className={`${lokCell} text-center`}>{getLangRating(lang, 'speaking')}</td>
                      <td className={`${lokCell} text-center`}>{getLangRating(lang, 'reading')}</td>
                      <td className={`${lokCell} text-center`}>{getLangRating(lang, 'writing')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* 8. Key Experience and Qualifications Statement */}
          {gov.keyExperienceStatement.trim() && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
                ८. मुख्य अनुभव तथा योग्यता विवरण / Key Experience &amp; Qualifications
              </Heading2Tag>
              <div className="border border-[#000000] px-3 py-2.5 text-[0.95em] leading-[1.55] overflow-visible">
                <CvDescriptionText text={gov.keyExperienceStatement.trim()} />
              </div>
            </section>
          )}

          {/* 9. Attachments Checklist */}
          <section className="break-inside-avoid overflow-visible">
            <Heading2Tag className="font-nepali text-[1.1em] leading-[1.45] font-bold bg-[#F3F4F6] border border-b-0 border-[#000000] px-2.5 py-[5px] break-after-avoid">
              ९. संलग्न कागजातहरूको विवरण / Attachments Checklist
            </Heading2Tag>
            <div
              className={`border border-[#000000] p-3 grid gap-2 text-[0.95em] leading-[1.52] overflow-visible ${
                forExport ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {gov.attachments.map((att) => (
                <div key={att.id} className="flex items-start gap-2 pb-[2px]">
                  <span className="font-bold text-[1.08em] leading-[1.4] pb-[2px] shrink-0">
                    {att.checked ? '☑' : '☐'}
                  </span>
                  <span className="pb-[2px]">
                    {att.labelNe} / {att.label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 10. Declaration, Date & Signature Box */}
          <footer className="break-inside-avoid border border-[#000000] p-3.5 space-y-4 overflow-visible">
            <p className="font-nepali text-[0.95em] leading-[1.55] font-medium text-[#000000] cv-prose-justify pb-[2px]">
              I declare that the above information is true and correct. (माथि उल्लेखित सम्पूर्ण
              विवरण सत्य र तथ्यपरक छन् भनी घोषणा गर्दछु।)
            </p>
            <div className="flex flex-wrap items-end justify-between gap-6 pt-2 pb-[2px]">
              <div className="space-y-1 text-[0.95em] leading-[1.5] pb-[2px]">
                <p>
                  <span className="font-semibold">मिति / Date:</span>{' '}
                  {gov.declarationDate.trim() || '_____________________'}
                </p>
              </div>
              <div className="flex flex-col items-center space-y-1.5 pb-[2px]">
                <div className="w-44 h-12 border border-[#000000] bg-[#FFFFFF]" />
                <span className="text-[0.95em] leading-[1.45] font-semibold pb-[2px]">
                  आवेदकको दस्तखत / Applicant&apos;s Signature
                </span>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* TEMPLATE 4C: GOVT BIODATA (Nepali Bio-Data Style: Centred Title, Photo Top Right, Label:Value Block, Simple Tables, Declaration) */}
      {cv.template === 'govt-biodata' && (
        <div
          className={`${
            forExport
              ? 'p-0 space-y-4 overflow-visible'
              : 'p-5 sm:p-8 print:p-0 space-y-4 overflow-visible'
          } text-[#000000] bg-[#FFFFFF] font-nepali`}
        >
          <div className="text-center border-b-2 border-[#000000] pb-2">
            <Heading1Tag className="font-nepali text-[1.45em] [overflow-wrap:anywhere] font-bold text-[#000000] leading-[1.4]">
              बायोडाटा / BIO-DATA
            </Heading1Tag>
          </div>

          {/* Label : Value Personal Details + Passport Photo Top Right */}
          <div className="flex items-start justify-between gap-4 overflow-visible">
            <div className="flex-1 min-w-0 space-y-1.5 text-[0.95em] leading-[1.55]">
              {[
                ['नाम / Full Name', [gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ')],
                ['आवेदित पद / Post Applied', p.headline.trim()],
                ['जन्म मिति / Date of Birth', dobCombined],
                ['लिङ्ग / Gender', gov.gender],
                ['वैवाहिक स्थिति / Marital Status', gov.maritalStatus],
                ['नागरिकता नं. / Citizenship No.', [gov.citizenshipNumber.trim(), gov.citizenshipDistrict.trim()].filter(Boolean).join(', ')],
                ['बुबाको नाम / Father’s Name', gov.fatherName.trim()],
                ['आमाको नाम / Mother’s Name', gov.motherName.trim()],
                ['स्थायी ठेगाना / Permanent Address', permAddressText],
                ['अस्थायी ठेगाना / Temporary Address', tempAddressText],
                ['फोन / Mobile', p.phone.trim()],
                ['इमेल / Email', p.email.trim()],
              ]
                .filter(([, val]) => Boolean(val))
                .map(([label, val], idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <span className="col-span-5 font-semibold text-[#111827]">{label}</span>
                    <span className="col-span-7 text-[#000000]">: {val}</span>
                  </div>
                ))}
            </div>

            <div className="w-[105px] h-[135px] border border-[#000000] flex items-center justify-center text-center p-1.5 shrink-0 bg-[#FFFFFF]">
              {showPhoto ? (
                <img
                  src={p.photoDataUrl}
                  alt={p.fullName || 'Passport photo'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-nepali cv-nepali-run text-[11px] leading-[1.4] text-[#4B5563]">
                  पासपोर्ट साइज फोटो
                  <br />
                  Passport Photo
                </span>
              )}
            </div>
          </div>

          {validEducation.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] font-bold border-b border-[#000000] pb-1 mb-2 break-after-avoid">
                शैक्षिक योग्यता / Educational Qualification
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.9em] leading-[1.5]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className={lokHeadCell}>तह / Degree</th>
                    <th className={lokHeadCell}>संस्था / Institution</th>
                    <th className={lokHeadCell}>वर्ष / Year</th>
                    <th className={lokHeadCell}>श्रेणी / Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {validEducation.map((edu) => (
                    <tr key={edu.id} className="break-inside-avoid">
                      <td className={lokCell}>{edu.degree.trim() || '—'}</td>
                      <td className={lokCell}>{edu.institution.trim() || '—'}</td>
                      <td className={lokCell}>{[edu.startYear.trim(), edu.endYear.trim()].filter(Boolean).join('–') || '—'}</td>
                      <td className={lokCell}>{edu.grade.trim() || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {validTrainings.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] font-bold border-b border-[#000000] pb-1 mb-2 break-after-avoid">
                तालिम / Training
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.9em] leading-[1.5]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className={lokHeadCell}>विषय / Course</th>
                    <th className={lokHeadCell}>संस्था / Provider</th>
                    <th className={lokHeadCell}>अवधि / Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {validTrainings.map((t) => (
                    <tr key={t.id} className="break-inside-avoid">
                      <td className={lokCell}>{t.title.trim() || '—'}</td>
                      <td className={lokCell}>{t.provider.trim() || '—'}</td>
                      <td className={lokCell}>{t.duration?.trim() || t.year.trim() || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {validExperiences.length > 0 && (
            <section className="overflow-visible">
              <Heading2Tag className="font-nepali text-[1.1em] font-bold border-b border-[#000000] pb-1 mb-2 break-after-avoid">
                कार्य अनुभव / Work Experience
              </Heading2Tag>
              <table className="w-full border-collapse border border-[#000000] text-[0.9em] leading-[1.5]">
                <thead>
                  <tr className="bg-[#F9FAFB]">
                    <th className={lokHeadCell}>अवधि / Period</th>
                    <th className={lokHeadCell}>कार्यालय / Organization</th>
                    <th className={lokHeadCell}>पद / Position</th>
                  </tr>
                </thead>
                <tbody>
                  {validExperiences.map((exp) => (
                    <tr key={exp.id} className="break-inside-avoid">
                      <td className={lokCell}>
                        {exp.dateRangeOverride?.trim() ||
                          formatDateSpan(exp.startMonth, exp.startYear, exp.endMonth, exp.endYear, exp.isCurrent) ||
                          '—'}
                      </td>
                      <td className={lokCell}>{exp.organization.trim() || '—'}</td>
                      <td className={lokCell}>{exp.jobTitle.trim() || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <footer className="pt-3 border-t border-[#000000] space-y-4 break-inside-avoid">
            <p className="font-nepali text-[0.95em] leading-[1.55] font-medium">
              I declare that the above information is true and correct to the best of my knowledge.
              (माथि उल्लेखित सम्पूर्ण विवरण मेरो ज्ञान अनुसार सत्य र तथ्यपरक छन् भनी घोषणा गर्दछु।)
            </p>
            <div className="flex flex-wrap items-end justify-between gap-6 pt-2 text-[0.95em]">
              <div>
                <span className="font-semibold">मिति / Date:</span>{' '}
                {gov.declarationDate.trim() || '_____________________'}
              </div>
              <div className="flex flex-col items-center space-y-1">
                <div className="w-40 h-10 border-b border-[#000000]" />
                <span className="font-semibold">दस्तखत / Signature</span>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* TEMPLATE 4D: GOVT COMPACT (Plain B&W Dense ATS-Friendly Government CV, No Boxes) */}
      {cv.template === 'govt-compact' && (
        <div
          className={`${
            forExport
              ? 'p-0 space-y-3.5 overflow-visible'
              : 'p-5 sm:p-7 print:p-0 space-y-3.5 overflow-visible'
          } text-[#000000] bg-[#FFFFFF] font-nepali`}
        >
          <header className="border-b-2 border-[#000000] pb-3 flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <Heading1Tag className="font-nepali text-[1.75em] [overflow-wrap:anywhere] font-bold text-[#000000] leading-[1.4]">
                {[gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ') ||
                  'Your Full Name'}
              </Heading1Tag>
              {p.headline.trim() && (
                <p className="text-[1.1em] font-semibold text-[#111827]">{p.headline.trim()}</p>
              )}
              {contactItems.length > 0 && (
                <p className="text-[0.9em] leading-[1.5] text-[#1F2A37] [overflow-wrap:anywhere]">
                  {contactItems.join(' | ')}
                </p>
              )}
              {(dobCombined || gov.citizenshipNumber.trim() || permAddressText) && (
                <p className="text-[0.9em] leading-[1.5] text-[#374151]">
                  {[
                    dobCombined ? `DOB: ${dobCombined}` : '',
                    gov.citizenshipNumber.trim()
                      ? `Citizenship: ${gov.citizenshipNumber.trim()}`
                      : '',
                    permAddressText ? `Permanent Address: ${permAddressText}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              )}
            </div>
            {showPhoto && (
              <img
                src={p.photoDataUrl}
                alt={p.fullName || 'Passport photo'}
                className="w-[84px] h-[108px] object-cover border border-[#000000] shrink-0"
              />
            )}
          </header>

          {renderMainSections({ classicBlack: true, compact: true })}
        </div>
      )}

      {/* DATA-DRIVEN TEMPLATES (10 built-in modern layouts + any custom Firestore templates) */}
      {![
        'classic',
        'modern-blue',
        'modern-photo',
        'compact',
        'loksewa',
        'govt-table',
        'govt-biodata',
        'govt-compact',
      ].includes(cv.template) && (
        <>
          {templateDef.layout === 'sidebar-left' && (
            <SidebarLeft
              cv={cv}
              templateDef={templateDef}
              tokens={tokens}
              orderedKeys={[]}
              forExport={forExport}
              decorativePreview={decorativePreview}
              renderMainSections={renderMainSections}
            />
          )}
          {templateDef.layout === 'sidebar-right' && (
            <SidebarRight
              cv={cv}
              templateDef={templateDef}
              tokens={tokens}
              orderedKeys={[]}
              forExport={forExport}
              decorativePreview={decorativePreview}
              renderMainSections={renderMainSections}
            />
          )}
          {templateDef.layout === 'header-band' && (
            <HeaderBand
              cv={cv}
              templateDef={templateDef}
              tokens={tokens}
              orderedKeys={[]}
              forExport={forExport}
              decorativePreview={decorativePreview}
              renderMainSections={renderMainSections}
            />
          )}
          {templateDef.layout === 'timeline' && (
            <Timeline
              cv={cv}
              templateDef={templateDef}
              tokens={tokens}
              orderedKeys={[]}
              forExport={forExport}
              decorativePreview={decorativePreview}
              renderMainSections={renderMainSections}
            />
          )}
          {(templateDef.layout === 'single-column' || templateDef.layout === 'gov-table') && (
            <SingleColumn
              cv={cv}
              templateDef={templateDef}
              tokens={tokens}
              orderedKeys={[]}
              forExport={forExport}
              decorativePreview={decorativePreview}
              renderMainSections={renderMainSections}
            />
          )}
        </>
      )}
    </div>
  );
}
