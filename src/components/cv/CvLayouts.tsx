import React from 'react';
import { Phone, Mail, MapPin, Globe } from 'lucide-react';
import type { CvDocumentData } from '../../types/cv';
import type { CvColorTokens } from '../../lib/cvColor';
import type { CvTemplateDefinition, CvTemplateStyle } from '../../lib/cvTemplates';

export interface CvLayoutProps {
  cv: CvDocumentData;
  templateDef: CvTemplateDefinition;
  tokens: CvColorTokens;
  orderedKeys: string[];
  forExport?: boolean;
  decorativePreview?: boolean;
  renderMainSections: (options?: {
    classicBlack?: boolean;
    compact?: boolean;
    omitSidebarSections?: boolean;
    styleOverride?: CvTemplateStyle;
    timelineMode?: boolean;
    summaryHeading?: string;
  }) => React.ReactNode;
}

function getHeadingFontClass(font: CvTemplateStyle['headingFont'], text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return 'font-nepali cv-nepali-run leading-[1.4]';
  if (font === 'serif') return 'font-serif leading-[1.38]';
  if (font === 'inter') return 'font-sans leading-[1.4]';
  return 'font-heading leading-[1.4]';
}

function getNameSizeClass(size: CvTemplateStyle['nameSize']): string {
  if (size === 'md') return 'text-[1.75em] [overflow-wrap:anywhere]';
  if (size === 'lg') return 'text-[1.95em] [overflow-wrap:anywhere]';
  return 'text-[2.1em] [overflow-wrap:anywhere]';
}

function getPhotoClass(shape: CvTemplateStyle['photoShape']): string {
  switch (shape) {
    case 'circle':
      return 'w-24 h-24 rounded-full object-cover shrink-0';
    case 'rounded-square':
      return 'w-24 h-24 rounded-xl object-cover shrink-0';
    case 'square':
    case 'passport-box':
      return 'w-20 h-20 rounded-none object-cover shrink-0';
    default:
      return 'hidden';
  }
}

function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CV';
  const first = Array.from(words[0])[0] || '';
  if (words.length === 1) return first.toUpperCase();
  const last = Array.from(words[words.length - 1])[0] || '';
  return `${first}${last}`.toUpperCase();
}

const SKILL_BAR_WIDTHS = [92, 86, 82, 78, 88, 74, 80, 72];

function renderSidebarContent(
  cv: CvDocumentData,
  tokens: CvColorTokens,
  style: CvTemplateStyle,
  isDarkBg: boolean,
  decorativePreview?: boolean
) {
  const p = cv.personal;
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );
  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  const validLanguages = cv.languages.filter((l) => l.name.trim());
  const showPhoto = Boolean(p.showPhoto && p.photoDataUrl && style.photoShape !== 'none');
  const showExtras = Boolean(
    p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())
  );
  const Heading2Tag = decorativePreview ? 'div' : 'h2';

  const headingColor = isDarkBg ? tokens.textOnAccent : tokens.readableAccent;
  const textColor = isDarkBg ? tokens.textOnAccent : '#1F2A37';
  const mutedColor = isDarkBg ? tokens.textOnAccent : '#4B5563';
  const ruleColor = isDarkBg ? 'rgba(255,255,255,0.28)' : tokens.rule;

  return (
    <div className="space-y-5 overflow-visible" style={{ color: textColor }}>
      {(showPhoto || style.photoShape === 'circle') && (
        <div className="flex justify-center pb-1">
          {showPhoto ? (
            <img
              src={p.photoDataUrl}
              alt={p.fullName || 'Candidate photo'}
              className={getPhotoClass(style.photoShape)}
              style={{
                border: isDarkBg ? '3px solid rgba(255,255,255,0.85)' : `2px solid ${tokens.accent}`,
                backgroundColor: '#FFFFFF',
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              className="inline-flex items-center justify-center w-14 h-14 rounded-2xl text-[20px] leading-none font-bold"
              style={{
                backgroundColor: isDarkBg ? 'rgba(255,255,255,0.16)' : tokens.accent,
                border: isDarkBg ? '1px solid rgba(255,255,255,0.3)' : 'none',
                color: tokens.textOnAccent,
              }}
            >
              {getInitials(p.fullName)}
            </div>
          )}
        </div>
      )}

      {contactItems.length > 0 && (
        <section className="space-y-2 break-inside-avoid overflow-visible">
          <Heading2Tag
            className={`text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide pb-1 ${getHeadingFontClass(
              style.headingFont,
              'Contact'
            )}`}
            style={{ color: headingColor, borderBottom: `1px solid ${ruleColor}` }}
          >
            Contact
          </Heading2Tag>
          <div className="space-y-2 text-[0.9em] leading-[1.52] [overflow-wrap:anywhere] overflow-visible">
            {p.phone.trim() && (
              <div className="flex items-start gap-2 pb-[2px]">
                <Phone className="w-3.5 h-3.5 shrink-0 mt-1" style={{ color: headingColor }} />
                <span>{p.phone.trim()}</span>
              </div>
            )}
            {p.email.trim() && (
              <div className="flex items-start gap-2 pb-[2px]">
                <Mail className="w-3.5 h-3.5 shrink-0 mt-1" style={{ color: headingColor }} />
                <span className="break-all">{p.email.trim()}</span>
              </div>
            )}
            {fullAddress && (
              <div className="flex items-start gap-2 pb-[2px]">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-1" style={{ color: headingColor }} />
                <span>{fullAddress}</span>
              </div>
            )}
            {p.portfolioUrl.trim() && (
              <div className="flex items-start gap-2 pb-[2px]">
                <Globe className="w-3.5 h-3.5 shrink-0 mt-1" style={{ color: headingColor }} />
                <span className="break-all">{p.portfolioUrl.trim()}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {showExtras && (
        <section className="space-y-1.5 break-inside-avoid overflow-visible">
          <Heading2Tag
            className={`text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide pb-1 ${getHeadingFontClass(
              style.headingFont,
              'Personal'
            )}`}
            style={{ color: headingColor, borderBottom: `1px solid ${ruleColor}` }}
          >
            Personal
          </Heading2Tag>
          {p.dateOfBirth.trim() && (
            <p className="text-[0.9em] leading-[1.5] pb-[2px]">
              <span className="font-semibold">DOB:</span> {p.dateOfBirth.trim()}
            </p>
          )}
          {p.nationality.trim() && (
            <p className="text-[0.9em] leading-[1.5] pb-[2px]">
              <span className="font-semibold">Nationality:</span> {p.nationality.trim()}
            </p>
          )}
        </section>
      )}

      {validSkills.length > 0 && (
        <section className="space-y-2 break-inside-avoid overflow-visible">
          <Heading2Tag
            className={`text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide pb-1 ${getHeadingFontClass(
              style.headingFont,
              'Skills'
            )}`}
            style={{ color: headingColor, borderBottom: `1px solid ${ruleColor}` }}
          >
            Skills
          </Heading2Tag>
          {style.skillStyle === 'bars' ? (
            <div className="space-y-2">
              {validSkills.map((skill, idx) => (
                <div key={`${skill}-${idx}`} className="space-y-1">
                  <div className="text-[0.88em] font-medium leading-[1.4]">{skill}</div>
                  <div
                    className="h-1.5 w-full rounded-full overflow-hidden"
                    style={{
                      backgroundColor: isDarkBg ? 'rgba(255,255,255,0.22)' : '#FFFFFF',
                    }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${SKILL_BAR_WIDTHS[idx % SKILL_BAR_WIDTHS.length]}%`,
                        backgroundColor: isDarkBg ? tokens.textOnAccent : tokens.accent,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-1 text-[0.9em] text-left overflow-visible">
              {validSkills.map((skill, idx) => (
                <li key={`${skill}-${idx}`} className="pb-[2px] flex items-start gap-1.5">
                  <span aria-hidden="true" style={{ opacity: 0.75 }}>
                    •
                  </span>
                  <span>{skill}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {validLanguages.length > 0 && (
        <section className="space-y-2 break-inside-avoid overflow-visible">
          <Heading2Tag
            className={`text-[0.9em] leading-[1.4] font-bold uppercase tracking-wide pb-1 ${getHeadingFontClass(
              style.headingFont,
              'Languages'
            )}`}
            style={{ color: headingColor, borderBottom: `1px solid ${ruleColor}` }}
          >
            Languages
          </Heading2Tag>
          <div className="space-y-1 text-[0.9em] leading-[1.5] overflow-visible">
            {validLanguages.map((langItem) => (
              <div key={langItem.id} className="flex justify-between gap-2 pb-[2px]">
                <span className="font-medium">{langItem.name.trim()}</span>
                <span className="text-[0.88em] shrink-0" style={{ color: mutedColor, opacity: 0.85 }}>
                  {langItem.level}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function SingleColumn({
  cv,
  templateDef,
  tokens,
  forExport,
  decorativePreview,
  renderMainSections,
}: CvLayoutProps) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const p = cv.personal;
  const style = templateDef.style;
  const isCompact = style.density === 'compact';
  const isMinimalMono = templateDef.id === 'minimal-mono';
  const isFresherFirst = templateDef.id === 'fresher-first';
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );
  const showPhoto = Boolean(p.showPhoto && p.photoDataUrl && style.photoShape !== 'none');
  const showExtras = Boolean(
    p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())
  );

  return (
    <div
      className={
        forExport
          ? `p-0 ${isCompact ? 'space-y-3.5' : 'space-y-5'} overflow-visible`
          : `${isCompact ? 'p-5 sm:p-7 space-y-3.5' : 'p-6 sm:p-9 space-y-5'} print:p-0 overflow-visible`
      }
    >
      <header
        className="pb-3.5 flex items-start justify-between gap-4 overflow-visible"
        style={{
          borderBottom: isMinimalMono
            ? `1px solid ${tokens.accent}`
            : `2px solid ${tokens.readableAccent}`,
        }}
      >
        <div className="space-y-1 min-w-0 pb-[2px] overflow-visible">
          <Heading1Tag
            className={`${getNameSizeClass(style.nameSize)} font-bold pb-[2px] ${getHeadingFontClass(
              style.headingFont,
              p.fullName
            )}`}
            style={{ color: isMinimalMono ? '#111827' : tokens.readableAccent }}
          >
            {p.fullName.trim() || 'Your Full Name'}
          </Heading1Tag>
          {p.headline.trim() && (
            <p className="text-[1.08em] font-medium text-[#374151] pb-[2px]">{p.headline.trim()}</p>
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
            className={getPhotoClass(style.photoShape)}
            style={{ border: `1px solid ${tokens.rule}` }}
          />
        )}
      </header>

      {renderMainSections({
        compact: isCompact,
        styleOverride: style,
        summaryHeading: isFresherFirst ? 'Career Objective' : undefined,
      })}
    </div>
  );
}

export function SidebarLeft({
  cv,
  templateDef,
  tokens,
  forExport,
  decorativePreview,
  renderMainSections,
}: CvLayoutProps) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const p = cv.personal;
  const style = templateDef.style;
  const isDarkSidebar = style.headerStyle === 'band';

  return (
    <div
      className={`grid overflow-visible ${
        forExport
          ? `grid-cols-12 ${decorativePreview ? 'min-h-[1033px]' : 'min-h-0'}`
          : 'grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0'
      }`}
    >
      <aside
        className={`${
          forExport ? 'col-span-4 min-w-0 p-5' : 'sm:col-span-4 print:col-span-4 min-w-0 p-5 sm:p-6 print:p-5'
        } overflow-visible [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}
        style={{
          backgroundColor: isDarkSidebar ? tokens.accent : tokens.softTint,
          borderRight: isDarkSidebar ? 'none' : `1px solid ${tokens.rule}`,
        }}
      >
        {renderSidebarContent(cv, tokens, style, isDarkSidebar, decorativePreview)}
      </aside>

      <div
        className={`${
          forExport ? 'col-span-8 min-w-0 p-6' : 'sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6'
        } bg-white space-y-4 overflow-visible`}
      >
        <header
          className="pb-3.5 overflow-visible"
          style={{ borderBottom: `2px solid ${tokens.rule}` }}
        >
          <Heading1Tag
            className={`${getNameSizeClass(style.nameSize)} font-bold pb-[2px] ${getHeadingFontClass(
              style.headingFont,
              p.fullName
            )}`}
            style={{ color: tokens.readableAccent }}
          >
            {p.fullName.trim() || 'Your Full Name'}
          </Heading1Tag>
          {p.headline.trim() && (
            <p className="text-[1.08em] font-medium text-[#374151] mt-1 pb-[2px]">
              {p.headline.trim()}
            </p>
          )}
        </header>
        {renderMainSections({
          omitSidebarSections: true,
          compact: style.density === 'compact',
          styleOverride: style,
        })}
      </div>
    </div>
  );
}

export function SidebarRight({
  cv,
  templateDef,
  tokens,
  forExport,
  decorativePreview,
  renderMainSections,
}: CvLayoutProps) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const p = cv.personal;
  const style = templateDef.style;
  const isDarkSidebar = style.headerStyle === 'band';

  return (
    <div
      className={`grid overflow-visible ${
        forExport
          ? `grid-cols-12 ${decorativePreview ? 'min-h-[1033px]' : 'min-h-0'}`
          : 'grid-cols-1 sm:grid-cols-12 print:grid-cols-12 min-h-[700px] sm:min-h-[900px] print:min-h-0'
      }`}
    >
      <div
        className={`${
          forExport ? 'col-span-8 min-w-0 p-6' : 'sm:col-span-8 print:col-span-8 p-5 sm:p-7 print:p-6'
        } bg-white space-y-4 overflow-visible`}
      >
        <header
          className="pb-3.5 overflow-visible"
          style={{ borderBottom: `2px solid ${tokens.accent}` }}
        >
          <Heading1Tag
            className={`${getNameSizeClass(style.nameSize)} font-bold pb-[2px] ${getHeadingFontClass(
              style.headingFont,
              p.fullName
            )}`}
            style={{ color: tokens.readableAccent }}
          >
            {p.fullName.trim() || 'Your Full Name'}
          </Heading1Tag>
          {p.headline.trim() && (
            <p className="text-[1.08em] font-medium text-[#374151] mt-1 pb-[2px]">
              {p.headline.trim()}
            </p>
          )}
        </header>
        {renderMainSections({
          omitSidebarSections: true,
          compact: style.density === 'compact',
          styleOverride: style,
        })}
      </div>

      <aside
        className={`${
          forExport ? 'col-span-4 min-w-0 p-5' : 'sm:col-span-4 print:col-span-4 min-w-0 p-5 sm:p-6 print:p-5'
        } overflow-visible [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}
        style={{
          backgroundColor: isDarkSidebar ? tokens.accent : tokens.softTint,
          borderLeft: isDarkSidebar ? 'none' : `1px solid ${tokens.rule}`,
        }}
      >
        {renderSidebarContent(cv, tokens, style, isDarkSidebar, decorativePreview)}
      </aside>
    </div>
  );
}

export function HeaderBand({
  cv,
  templateDef,
  tokens,
  forExport,
  decorativePreview,
  renderMainSections,
}: CvLayoutProps) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const p = cv.personal;
  const style = templateDef.style;
  const isSoftSplit = style.headerStyle === 'split';
  const isRounded = style.headerStyle === 'rounded';
  const isBoldBand = templateDef.id === 'bold-band';
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );
  const showPhoto = Boolean(
    templateDef.supportsPhoto && p.showPhoto && p.photoDataUrl && style.photoShape !== 'none'
  );

  return (
    <div className="overflow-visible">
      <header
        className={`${forExport ? 'p-6' : 'p-6 sm:p-8 print:p-6'} ${
          isRounded ? 'rounded-b-3xl' : isSoftSplit ? 'rounded-2xl mx-4 mt-4' : ''
        } flex items-center justify-between gap-4 overflow-visible [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}
        style={{
          backgroundColor: isSoftSplit ? tokens.softTint : tokens.accent,
          color: isSoftSplit ? '#1F2A37' : tokens.textOnAccent,
          border: isSoftSplit ? `1px solid ${tokens.rule}` : 'none',
        }}
      >
        <div className="min-w-0 space-y-1">
          <Heading1Tag
            className={`${getNameSizeClass(style.nameSize)} font-bold pb-[2px] ${getHeadingFontClass(
              style.headingFont,
              p.fullName
            )}`}
            style={isSoftSplit ? { color: tokens.readableAccent } : undefined}
          >
            {p.fullName.trim() || 'Your Full Name'}
          </Heading1Tag>
          {p.headline.trim() && (
            <p className="text-[1.08em] font-medium opacity-90 pb-[2px]">{p.headline.trim()}</p>
          )}
          {!isBoldBand && contactItems.length > 0 && (
            <p className="text-[0.9em] leading-[1.5] opacity-85 pt-1 [overflow-wrap:anywhere]">
              {contactItems.join(' · ')}
            </p>
          )}
        </div>
        {showPhoto && (
          <img
            src={p.photoDataUrl}
            alt={p.fullName || 'Candidate photo'}
            className={`${getPhotoClass(style.photoShape)} ${isRounded ? '-mb-10 shadow-md' : ''}`}
            style={{
              border: isSoftSplit ? `2px solid ${tokens.accent}` : '3px solid #FFFFFF',
              backgroundColor: '#FFFFFF',
            }}
          />
        )}
      </header>

      {/* Bold Band Key Facts Strip */}
      {isBoldBand && contactItems.length > 0 && (
        <div
          className="px-6 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9em] font-medium border-b"
          style={{
            backgroundColor: tokens.softTint,
            borderColor: tokens.rule,
            color: tokens.readableAccent,
          }}
        >
          {contactItems.map((item, idx) => (
            <span key={idx}>{item}</span>
          ))}
        </div>
      )}

      <div
        className={`${
          forExport ? 'p-6' : 'p-6 sm:p-8 print:p-6'
        } ${isRounded && showPhoto ? 'pt-10' : ''} space-y-4 overflow-visible`}
      >
        {renderMainSections({ compact: style.density === 'compact', styleOverride: style })}
      </div>
    </div>
  );
}

export function Timeline({
  cv,
  templateDef,
  tokens,
  forExport,
  decorativePreview,
  renderMainSections,
}: CvLayoutProps) {
  const Heading1Tag = decorativePreview ? 'div' : 'h1';
  const p = cv.personal;
  const style = templateDef.style;
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );
  const showPhoto = Boolean(p.showPhoto && p.photoDataUrl && style.photoShape !== 'none');

  return (
    <div className={forExport ? 'p-0 space-y-5 overflow-visible' : 'p-6 sm:p-9 print:p-0 space-y-5 overflow-visible'}>
      <header
        className="pb-3.5 flex items-center justify-between gap-4 overflow-visible"
        style={{ borderBottom: `2px solid ${tokens.accent}` }}
      >
        <div className="min-w-0 space-y-1">
          <Heading1Tag
            className={`${getNameSizeClass(style.nameSize)} font-bold pb-[2px] ${getHeadingFontClass(
              style.headingFont,
              p.fullName
            )}`}
            style={{ color: tokens.readableAccent }}
          >
            {p.fullName.trim() || 'Your Full Name'}
          </Heading1Tag>
          {p.headline.trim() && (
            <p className="text-[1.08em] font-medium text-[#374151] pb-[2px]">{p.headline.trim()}</p>
          )}
          {contactItems.length > 0 && (
            <p className="text-[0.95em] leading-[1.52] text-[#4B5563] [overflow-wrap:anywhere]">
              {contactItems.join(' · ')}
            </p>
          )}
        </div>
        {showPhoto && (
          <img
            src={p.photoDataUrl}
            alt={p.fullName || 'Candidate photo'}
            className={getPhotoClass(style.photoShape)}
            style={{ border: `2px solid ${tokens.accent}` }}
          />
        )}
      </header>

      {renderMainSections({
        compact: style.density === 'compact',
        styleOverride: style,
        timelineMode: true,
      })}
    </div>
  );
}

export function GovTable(props: CvLayoutProps) {
  return <SingleColumn {...props} />;
}
