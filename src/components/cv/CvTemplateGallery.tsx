import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  Image,
  ImageOff,
  Landmark,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import type { CvDocumentData, CvTemplateId } from '../../types/cv';
import { GALLERY_QUICK_COLOR_DOTS } from '../../lib/cvColor';
import {
  getCvTemplateDef,
  type CvTemplateDefinition,
} from '../../lib/cvTemplates';
import {
  applyCvSampleOverride,
  resolveTemplateDisplayText,
  useEffectiveCvTemplates,
  type CvSampleOverrideDoc,
} from '../../lib/cvTemplateStore';
import {
  CV_SECTORS,
  CV_SECTOR_SAMPLES,
  buildSamplePreviewCv,
  type CvSectorId,
  type CvSectorSample,
} from '../../lib/cvSamples';
import { A4_HEIGHT_PX, A4_MARGIN_PX, A4_WIDTH_PX } from '../../lib/cvPagination';
import { SITE_COPY, formatStatNumber, type SiteLanguage } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { EmptyState } from '../EmptyState';
import { RevealSection } from '../MotionPrimitives';
import { CvPreviewSheet } from './CvPreviewSheet';

export interface CvGallerySelection {
  template: CvTemplateId;
  showPhoto: boolean;
  sample: CvSectorSample;
  loadSampleContent: boolean;
}

export interface CvGalleryPreviewPayload {
  sampleCv: CvDocumentData;
  title: string;
  template: CvTemplateId;
  showPhoto: boolean;
  sample: CvSectorSample;
  loadSampleContent: boolean;
  accentHex?: string;
}

interface GalleryCardItem {
  id: string;
  sample: CvSectorSample;
  template: CvTemplateId;
  isRecommended: boolean;
}

function findSampleForTemplate(tplId: CvTemplateId, sectors: string[]): CvSectorSample {
  const byRec = CV_SECTOR_SAMPLES.find((s) => s.recommendedTemplate === tplId);
  if (byRec) return byRec;
  const bySector = CV_SECTOR_SAMPLES.find((s) => sectors.includes(s.sector));
  return bySector || CV_SECTOR_SAMPLES[0];
}

function getModernTemplatesForSector(
  sample: CvSectorSample,
  modernTemplates: CvTemplateDefinition[]
): CvTemplateId[] {
  const sector = sample.sector;
  const matching = modernTemplates.filter((t) => t.sectors.includes(sector)).map((t) => t.id);
  const others = modernTemplates.filter((t) => !t.sectors.includes(sector)).map((t) => t.id);
  const combined = [...matching, ...others];
  if (
    modernTemplates.some((t) => t.id === sample.recommendedTemplate) &&
    getCvTemplateDef(sample.recommendedTemplate).group === 'modern'
  ) {
    return [sample.recommendedTemplate, ...combined.filter((t) => t !== sample.recommendedTemplate)];
  }
  return combined;
}

/**
 * Lightweight lazy-mounted A4 miniature preview of CvPreviewSheet.
 * - Renders a clean A4 paper wireframe on SSR and before scrolled near viewport.
 * - Uses ResizeObserver to fit 794x1123px A4 cleanly to card width without overflow.
 * - Memoized so typing inside the CV editor never re-renders gallery thumbnails.
 */
const CvMiniA4Preview = React.memo(function CvMiniA4Preview({
  sample,
  lang,
  template,
  withPhoto,
  accentHex,
  sampleOverride,
}: {
  sample: CvSectorSample;
  lang: SiteLanguage;
  template: CvTemplateId;
  withPhoto: boolean;
  accentHex?: string;
  sampleOverride?: CvSampleOverrideDoc;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldRenderSheet, setShouldRenderSheet] = useState(false);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / A4_WIDTH_PX);
      }
    };

    updateScale();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScale());
      ro.observe(el);
    }

    if (typeof IntersectionObserver === 'undefined') {
      setShouldRenderSheet(true);
      return () => {
        ro?.disconnect();
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRenderSheet(true);
          io.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      ro?.disconnect();
    };
  }, []);

  const previewCv = useMemo(() => {
    if (!shouldRenderSheet) return null;
    const built = buildSamplePreviewCv(sample, lang, template, withPhoto, false);
    const merged = applyCvSampleOverride(built, sampleOverride);
    return accentHex ? { ...merged, accentHex } : merged;
  }, [shouldRenderSheet, sample, lang, template, withPhoto, accentHex, sampleOverride]);

  const hasSidebar = template === 'modern-photo' || template === 'modern-blue';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative w-full aspect-[1/1.414] rounded-xl bg-white border border-primary-line overflow-hidden pointer-events-none select-none shadow-[0_2px_10px_rgba(30,78,140,0.06)] [content-visibility:auto]"
    >
      {previewCv ? (
        <div
          style={{
            width: `${A4_WIDTH_PX}px`,
            height: `${A4_HEIGHT_PX}px`,
            padding: `${A4_MARGIN_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
          className="bg-white box-border"
        >
          <CvPreviewSheet cv={previewCv} forExport decorativePreview />
        </div>
      ) : (
        /* SSR & off-screen crisp paper wireframe */
        <div className="w-full h-full p-3.5 bg-white flex gap-2.5">
          {hasSidebar && (
            <div
              className={`w-[32%] h-full rounded-md p-2 space-y-2 ${
                template === 'modern-photo' ? 'bg-[#1E4E8C]/90' : 'bg-[#EAF3FC]'
              }`}
            >
              {withPhoto ? (
                <div
                  className={`w-8 h-8 mx-auto rounded-full ${
                    template === 'modern-photo' ? 'bg-white/35' : 'bg-[#2F73BF]/25'
                  }`}
                />
              ) : (
                <div
                  className={`w-6 h-6 mx-auto rounded-md ${
                    template === 'modern-photo' ? 'bg-white/25' : 'bg-[#2F73BF]/20'
                  }`}
                />
              )}
              <div
                className={`h-1.5 w-4/5 rounded ${
                  template === 'modern-photo' ? 'bg-white/40' : 'bg-[#2F73BF]/30'
                }`}
              />
              <div
                className={`h-1.5 w-3/5 rounded ${
                  template === 'modern-photo' ? 'bg-white/25' : 'bg-[#2F73BF]/20'
                }`}
              />
              <div
                className={`h-1.5 w-4/5 rounded ${
                  template === 'modern-photo' ? 'bg-white/25' : 'bg-[#2F73BF]/20'
                }`}
              />
            </div>
          )}
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-2.5 w-2/3 rounded bg-[#1E4E8C]/25" />
            <div className="h-1.5 w-1/2 rounded bg-primary-tint" />
            <div className="h-px w-full bg-[#E2ECF7]" />
            <div className="space-y-1.5 pt-1">
              <div className="h-1.5 w-full rounded bg-[#EAF3FC]" />
              <div className="h-1.5 w-5/6 rounded bg-[#EAF3FC]" />
              <div className="h-1.5 w-4/6 rounded bg-[#EAF3FC]" />
            </div>
            <div className="space-y-1.5 pt-2">
              <div className="h-2 w-1/3 rounded bg-[#2F73BF]/25" />
              <div className="h-1.5 w-full rounded bg-[#F1F5F9]" />
              <div className="h-1.5 w-11/12 rounded bg-[#F1F5F9]" />
              <div className="h-1.5 w-4/5 rounded bg-[#F1F5F9]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export const CvTemplateGallery = React.memo(function CvTemplateGallery({
  activeTemplate,
  lang,
  isEditorEmpty,
  onSelectTemplate,
  onPreviewSample,
}: {
  activeTemplate: CvTemplateId;
  lang: SiteLanguage;
  isEditorEmpty: boolean;
  onSelectTemplate: (selection: CvGallerySelection) => void;
  onPreviewSample: (payload: CvGalleryPreviewPayload) => void;
}) {
  const rb = SITE_COPY[lang].resumeBuilder;
  const g = rb.gallery;
  const nepaliClass = lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : '';

  const [groupFilter, setGroupFilter] = useState<'all' | 'government' | 'modern'>('all');
  const [selectedSector, setSelectedSector] = useState<'all' | CvSectorId>('all');
  const [photoMode, setPhotoMode] = useState<'with' | 'without'>('with');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [loadContentByCard, setLoadContentByCard] = useState<Record<string, boolean>>({});
  const [cardColorById, setCardColorById] = useState<Record<string, string>>({});

  const {
    templates: effectiveTemplates,
    settings: cvSettings,
    samples: cvSamples,
    loading: overridesLoading,
  } = useEffectiveCvTemplates();

  const withPhoto = photoMode === 'with';

  const govTemplates = useMemo(
    () => effectiveTemplates.filter((t) => t.group === 'government'),
    [effectiveTemplates]
  );
  const modernTemplates = useMemo(
    () => effectiveTemplates.filter((t) => t.group === 'modern'),
    [effectiveTemplates]
  );
  const modernSectors = useMemo(() => CV_SECTORS.filter((s) => s.id !== 'government'), []);

  const govCards = useMemo<GalleryCardItem[]>(() => {
    const govSample =
      CV_SECTOR_SAMPLES.find((s) => s.sector === 'government') || CV_SECTOR_SAMPLES[0];
    return govTemplates.map((tplDef) => ({
      id: `${govSample.id}-${tplDef.id}`,
      sample: govSample,
      template: tplDef.id,
      isRecommended: tplDef.id === 'loksewa' || Boolean(tplDef.featured),
    }));
  }, [govTemplates]);

  const modernCards = useMemo<GalleryCardItem[]>(() => {
    if (selectedSector === 'all') {
      return modernTemplates.map((tplDef) => {
        const sample = findSampleForTemplate(tplDef.id, tplDef.sectors);
        return {
          id: `${sample.id}-${tplDef.id}`,
          sample,
          template: tplDef.id,
          isRecommended: tplDef.id === sample.recommendedTemplate || Boolean(tplDef.featured),
        };
      });
    }

    const sectorSample = CV_SECTOR_SAMPLES.find((s) => s.sector === selectedSector);
    if (!sectorSample) return [];

    return getModernTemplatesForSector(sectorSample, modernTemplates).map((tpl) => ({
      id: `${sectorSample.id}-${tpl}`,
      sample: sectorSample,
      template: tpl,
      isRecommended:
        tpl === sectorSample.recommendedTemplate ||
        getCvTemplateDef(tpl).sectors.includes(selectedSector),
    }));
  }, [selectedSector, modernTemplates]);

  const allCards = useMemo(() => [...govCards, ...modernCards], [govCards, modernCards]);

  // Determine which single card shows the "Selected" highlight
  const highlightedCardId = useMemo(() => {
    if (selectedCardId) {
      const exact = allCards.find((c) => c.id === selectedCardId && c.template === activeTemplate);
      if (exact) return exact.id;
    }
    const firstMatch = allCards.find((c) => c.template === activeTemplate);
    return firstMatch ? firstMatch.id : null;
  }, [allCards, selectedCardId, activeTemplate]);

  const handleSelectGroup = (group: 'government' | 'modern') => {
    const nextGroup = groupFilter === group ? 'all' : group;
    setGroupFilter(nextGroup);
    if (nextGroup !== 'all' && typeof document !== 'undefined') {
      const targetId =
        nextGroup === 'government' ? 'cv-gov-group-section' : 'cv-modern-group-section';
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }, 40);
    }
  };

  const getTemplateDisplay = (tpl: CvTemplateId) =>
    resolveTemplateDisplayText(getCvTemplateDef(tpl), lang, rb.templates);

  const getTemplateLabel = (tpl: CvTemplateId): string => getTemplateDisplay(tpl).label;

  const getTemplateDesc = (tpl: CvTemplateId): string => getTemplateDisplay(tpl).desc;

  const handleToggleLoadSample = (cardId: string, checked: boolean) => {
    setLoadContentByCard((prev) => ({ ...prev, [cardId]: checked }));
  };

  const buildEditorHref = (card: GalleryCardItem): string => {
    const tplDef = getCvTemplateDef(card.template);
    const params = new URLSearchParams();
    params.set('template', card.template);
    params.set('photo', tplDef.supportsPhoto && withPhoto ? '1' : '0');
    const chosenColor = cardColorById[card.id];
    if (chosenColor && tplDef.supportsColor) {
      params.set('color', chosenColor.replace('#', ''));
    }
    if (isEditorEmpty && loadContentByCard[card.id]) {
      params.set('sample', card.sample.id);
    }
    return `/resume-builder/editor?${params.toString()}`;
  };

  const handleUseCard = (card: GalleryCardItem) => {
    setSelectedCardId(card.id);
    const shouldLoadContent = isEditorEmpty && Boolean(loadContentByCard[card.id]);
    onSelectTemplate({
      template: card.template,
      showPhoto: withPhoto,
      sample: card.sample,
      loadSampleContent: shouldLoadContent,
    });
  };

  const handlePreviewCard = (card: GalleryCardItem) => {
    const built = buildSamplePreviewCv(card.sample, lang, card.template, withPhoto, false);
    const merged = applyCvSampleOverride(built, cvSamples[`${card.sample.sector}_${lang}`]);
    const chosenColor = cardColorById[card.id];
    const sampleCv =
      chosenColor && getCvTemplateDef(card.template).supportsColor
        ? { ...merged, accentHex: chosenColor }
        : merged;
    const jobTitle = card.sample.jobTitle[lang];
    const tplLabel = getTemplateLabel(card.template);
    onPreviewSample({
      sampleCv,
      title: `${jobTitle} — ${tplLabel}`,
      template: card.template,
      showPhoto: withPhoto,
      sample: card.sample,
      loadSampleContent: isEditorEmpty && Boolean(loadContentByCard[card.id]),
      accentHex:
        chosenColor && getCvTemplateDef(card.template).supportsColor ? chosenColor : undefined,
    });
  };

  const renderGalleryCard = (card: GalleryCardItem, idx: number, forcePhoto?: boolean) => {
    const isSelected = highlightedCardId === card.id;
    const jobTitle = card.sample.jobTitle[lang];
    const sectorLabel = g.sectors[card.sample.sector];
    const levelLabel = g.experienceLevels[card.sample.experienceLevel];
    const tplDisplay = getTemplateDisplay(card.template);
    const tplLabel = tplDisplay.label;
    const tplBadge = tplDisplay.badge;
    const tplDef = getCvTemplateDef(card.template);
    const effectiveWithPhoto = forcePhoto ?? (tplDef.supportsPhoto && withPhoto);
    const checkboxChecked = Boolean(loadContentByCard[card.id]);
    const checkboxId = `gallery-load-sample-${card.id}`;
    const editorHref = buildEditorHref(card);

    return (
      <RevealSection key={card.id} delay={Math.min(idx, 7) * 0.04} className="h-full">
        <article
          aria-label={g.cardAriaLabel(jobTitle, tplLabel)}
          className={`h-full flex flex-col bg-white rounded-2xl border p-4 shadow-[0_4px_18px_rgba(30,78,140,0.06)] transition-all duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${
            isSelected
              ? 'border-[#2F73BF] ring-2 ring-[#2F73BF]/85 shadow-[0_8px_24px_rgba(47,115,191,0.14)]'
              : 'border-primary-line hover:border-[#B8D4F2] hover:shadow-[0_8px_24px_rgba(30,78,140,0.1)]'
          }`}
        >
          {/* Top status badge strip (Selected / Loksewa or custom badge) */}
          {(isSelected || Boolean(tplBadge)) && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5">
              {isSelected ? (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold ${nepaliClass}`}
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                  <span>{g.selectedBadge}</span>
                </span>
              ) : (
                <span />
              )}
              {tplBadge && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF7E6] border border-[#F5A623]/40 text-[#8A5200] text-xs font-semibold ${nepaliClass}`}
                >
                  {tplBadge}
                </span>
              )}
            </div>
          )}

          {/* Scaled A4 Mini-Preview (clickable link to editor) */}
          <Link
            to={editorHref}
            aria-label={g.cardAriaLabel(jobTitle, tplLabel)}
            className="block bg-[#F6FAFE] rounded-xl p-2.5 border border-[#EAF3FC] hover:border-[#2F73BF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
          >
            <CvMiniA4Preview
              sample={card.sample}
              lang={lang}
              template={card.template}
              withPhoto={effectiveWithPhoto}
              accentHex={cardColorById[card.id]}
              sampleOverride={cvSamples[`${card.sample.sector}_${lang}`]}
            />
          </Link>

          {/* 5 Quick-Try Colour Dots (hidden on Government / non-color templates) */}
          {tplDef.supportsColor && (
            <div
              className="flex items-center justify-center gap-1.5 mt-2.5"
              role="group"
              aria-label={rb.accentAria}
            >
              {GALLERY_QUICK_COLOR_DOTS.map((dot) => {
                const activeDot =
                  (cardColorById[card.id] || tplDef.defaultAccent).toUpperCase() ===
                  dot.hex.toUpperCase();
                return (
                  <button
                    key={dot.id}
                    type="button"
                    onClick={() => setCardColorById((prev) => ({ ...prev, [card.id]: dot.hex }))}
                    aria-label={rb.workspace.quickColorAria(dot.label)}
                    aria-pressed={activeDot}
                    title={dot.label}
                    className="p-1 rounded-full focus-visible:outline-2 focus-visible:outline-[#2F73BF] cursor-pointer"
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-full border border-black/15 transition-transform ${
                        activeDot
                          ? 'ring-2 ring-offset-1 ring-[#2F73BF] scale-110'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: dot.hex }}
                    />
                  </button>
                );
              })}
            </div>
          )}

          {/* Card Details */}
          <div className="mt-3.5 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div>
                <h3
                  className={`font-heading text-base font-bold text-[#1F2A37] ${
                    lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                  }`}
                >
                  {tplLabel}
                </h3>
                <p className={`text-xs text-[#5B6B7E] line-clamp-2 mt-0.5 ${nepaliClass}`}>
                  {getTemplateDesc(card.template)}
                </p>
              </div>

              {/* Sector, experience level & ATS-friendly badge */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#EAF3FC] text-[#1E4E8C] font-semibold ${nepaliClass}`}
                >
                  {sectorLabel}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#F4F7FA] text-[#5B6B7E] font-medium ${nepaliClass}`}
                >
                  {levelLabel}
                </span>
                {tplDef.atsFriendly && (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold ${nepaliClass}`}
                  >
                    {g.atsFriendlyBadge}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-xs text-[#5B6B7E]">
                <span className={`truncate max-w-[60%] ${nepaliClass}`}>{jobTitle}</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-primary-line bg-primary-soft text-[#5B6B7E] font-medium ${nepaliClass}`}
                >
                  {effectiveWithPhoto ? (
                    <Image className="w-3 h-3 text-[#2F73BF]" aria-hidden="true" />
                  ) : (
                    <ImageOff className="w-3 h-3 text-[#5B6B7E]" aria-hidden="true" />
                  )}
                  <span>{effectiveWithPhoto ? g.photoBadge : g.noPhotoBadge}</span>
                </span>
              </div>
            </div>

            {/* Empty-editor opt-in checkbox & Actions */}
            <div className="space-y-2.5 pt-2 border-t border-[#EEF4FB]">
              {isEditorEmpty && (
                <label
                  htmlFor={checkboxId}
                  className={`flex items-center gap-2.5 min-h-[44px] py-1 text-xs font-medium text-[#1F2A37] cursor-pointer select-none ${nepaliClass}`}
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={checkboxChecked}
                    onChange={(e) => handleToggleLoadSample(card.id, e.target.checked)}
                    className="w-4 h-4 rounded border-[#BBD4F0] text-[#2F73BF] focus:ring-[#2F73BF] shrink-0 cursor-pointer"
                  />
                  <span>{g.startWithSampleLabel}</span>
                </label>
              )}

              <div className="flex items-center gap-2">
                <Link
                  to={editorHref}
                  onClick={() => handleUseCard(card)}
                  className={`flex-1 inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass}`}
                >
                  {g.useTemplateBtn}
                </Link>
                <button
                  type="button"
                  onClick={() => handlePreviewCard(card)}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-[#1E4E8C] hover:bg-[#EAF3FC] text-xs sm:text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass}`}
                >
                  <Eye className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{g.previewBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </article>
      </RevealSection>
    );
  };

  const resolvedGalleryTitle = cvSettings?.galleryTitle?.[lang]?.trim() || g.title;
  const resolvedAtsTip = cvSettings?.atsTip?.[lang]?.trim() || g.atsTipLine;
  const resolvedGovTitle = cvSettings?.governmentCard?.title?.[lang]?.trim() || g.govGroupTitle;
  const resolvedGovSubtitle =
    cvSettings?.governmentCard?.line?.[lang]?.trim() || g.govGroupSubtitle;
  const resolvedGovNote = cvSettings?.governmentCard?.note?.[lang]?.trim() || g.govNoticeNote;
  const resolvedModernTitle = cvSettings?.modernCard?.title?.[lang]?.trim() || g.modernGroupTitle;
  const resolvedModernSubtitle =
    cvSettings?.modernCard?.line?.[lang]?.trim() || g.modernGroupSubtitle;

  const renderSkeletonGrid = (count: number) => (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`tpl-skeleton-${idx}`}
          className="h-full flex flex-col bg-white rounded-2xl border border-primary-line p-4 shadow-[0_4px_18px_rgba(30,78,140,0.04)] animate-pulse motion-reduce:animate-none"
        >
          <div className="bg-[#F6FAFE] rounded-xl p-2.5 border border-[#EAF3FC]">
            <div className="w-full aspect-[794/1123] rounded-md bg-[#EBF3FC]" />
          </div>
          <div className="mt-4 space-y-2.5 flex-1">
            <div className="h-4 w-2/3 rounded bg-[#E2ECF7]" />
            <div className="h-3 w-full rounded bg-[#EEF4FB]" />
            <div className="flex gap-2 pt-1">
              <div className="h-5 w-16 rounded-lg bg-[#EAF3FC]" />
              <div className="h-5 w-16 rounded-lg bg-[#F4F7FA]" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF4FB] flex items-center gap-2">
            <div className="h-11 flex-1 rounded-xl bg-primary-tint" />
            <div className="h-11 w-20 rounded-xl bg-[#EEF4FB]" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <section aria-labelledby="cv-template-gallery-heading" className="space-y-6 print:hidden">
      {/* Compact Heading + Left/Right Style Selector */}
      <div className="space-y-3">
        <div
          id="cv-template-gallery-heading"
          className="relative flex flex-col sm:flex-row items-center justify-center gap-2"
        >
          <h2
            className={`inline-flex items-center justify-center gap-2 font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] text-center ${
              lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
            }`}
          >
            <LayoutTemplate
              className="w-4 h-4 text-[#2F73BF] shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{resolvedGalleryTitle}</span>
          </h2>

          {groupFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`sm:absolute sm:right-0 min-h-[44px] px-2 inline-flex items-center text-xs sm:text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass}`}
            >
              {g.showAllTemplates}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Left: Lok Sewa & Government */}
          <button
            type="button"
            onClick={() => handleSelectGroup('government')}
            aria-pressed={groupFilter === 'government'}
            className={`group relative overflow-hidden text-left rounded-xl px-4 py-3 border transition-all duration-200 motion-reduce:transition-none cursor-pointer min-h-[58px] shadow-[0_2px_8px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_24px_rgba(30,78,140,0.09)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${
              groupFilter === 'government'
                ? 'bg-[#FFFDF8] border-[#2F73BF] ring-1 ring-[#2F73BF]/35'
                : 'bg-white border-primary-line hover:border-[#F5A623]/65'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -right-5 -top-5 w-24 h-24 rounded-full bg-[#FEF3C7]/80 transition-all duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                groupFilter === 'government'
                  ? 'opacity-90 scale-110'
                  : 'opacity-50 group-hover:opacity-95 group-hover:scale-125'
              }`}
            />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[linear-gradient(135deg,#F5A623_0%,#D97706_100%)] text-white shadow-[0_4px_12px_rgba(217,119,6,0.26)] transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0"
                >
                  <Landmark className="w-5 h-5" strokeWidth={1.85} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span
                      className={`font-heading text-sm sm:text-[15px] font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors ${
                        lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                      }`}
                    >
                      {resolvedGovTitle}
                    </span>
                    <span
                      className={`text-xs font-medium text-[#9A5B00] whitespace-nowrap shrink-0 ${nepaliClass}`}
                    >
                      · {g.govGroupBadge}
                    </span>
                  </div>
                  <p className={`text-xs text-[#5B6B7E] mt-0.5 ${nepaliClass}`}>
                    {resolvedGovSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-semibold text-[#1E4E8C] tabular-nums whitespace-nowrap ${nepaliClass}`}
                >
                  {g.templatesCount(formatStatNumber(govCards.length, lang))}
                </span>
                {groupFilter === 'government' ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2F73BF] text-white shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FFF7E6] text-[#9A5B00] group-hover:bg-[#FEF3C7] group-hover:translate-x-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 shrink-0"
                  >
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Right: Modern & Professional */}
          <button
            type="button"
            onClick={() => handleSelectGroup('modern')}
            aria-pressed={groupFilter === 'modern'}
            className={`group relative overflow-hidden text-left rounded-xl px-4 py-3 border transition-all duration-200 motion-reduce:transition-none cursor-pointer min-h-[58px] shadow-[0_2px_8px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_24px_rgba(30,78,140,0.09)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${
              groupFilter === 'modern'
                ? 'bg-[#F4F9FF] border-[#2F73BF] ring-1 ring-[#2F73BF]/35'
                : 'bg-white border-primary-line hover:border-[#2F73BF]/60'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -right-5 -top-5 w-24 h-24 rounded-full bg-primary-tint/85 transition-all duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                groupFilter === 'modern'
                  ? 'opacity-90 scale-110'
                  : 'opacity-50 group-hover:opacity-95 group-hover:scale-125'
              }`}
            />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white shadow-[0_4px_12px_rgba(30,78,140,0.26)] transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0"
                >
                  <Sparkles className="w-5 h-5" strokeWidth={1.85} />
                </span>
                <div className="min-w-0">
                  <span
                    className={`block font-heading text-sm sm:text-[15px] font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors ${
                      lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                    }`}
                  >
                    {resolvedModernTitle}
                  </span>
                  <p className={`text-xs text-[#5B6B7E] mt-0.5 ${nepaliClass}`}>
                    {resolvedModernSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-semibold text-[#1E4E8C] tabular-nums whitespace-nowrap ${nepaliClass}`}
                >
                  {g.templatesCount(formatStatNumber(modernTemplates.length, lang))}
                </span>
                {groupFilter === 'modern' ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2F73BF] text-white shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-soft text-[#5B6B7E] group-hover:bg-[#EAF3FC] group-hover:text-[#1E4E8C] group-hover:translate-x-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 shrink-0"
                  >
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>

        <p className={`text-xs text-[#5B6B7E] ${nepaliClass}`}>
          {resolvedAtsTip}
        </p>
      </div>

      {/* GROUP 1 (FIRST): Lok Sewa & Government */}
      {(groupFilter === 'all' || groupFilter === 'government') && (
        <div id="cv-gov-group-section" className="space-y-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-primary-line pb-3">
            <div className="space-y-1">
              <h3 className={`font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] ${nepaliClass}`}>
                {resolvedGovTitle}
              </h3>
              <p className={`text-xs sm:text-sm text-[#5B6B7E] ${nepaliClass}`}>
                {resolvedGovNote}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold ${nepaliClass}`}
            >
              <Image className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{g.govPhotoBoxNote}</span>
            </span>
          </div>

          {overridesLoading ? (
            renderSkeletonGrid(Math.max(4, govCards.length))
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {govCards.map((card, idx) => renderGalleryCard(card, idx, true))}
            </div>
          )}
        </div>
      )}

      {/* GROUP 2 (SECOND): Modern & Professional */}
      {(groupFilter === 'all' || groupFilter === 'modern') && (
        <div id="cv-modern-group-section" className="space-y-5 scroll-mt-24">
          <div className="border-b border-primary-line pb-3 space-y-1">
            <h3 className={`font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] ${nepaliClass}`}>
              {resolvedModernTitle}
            </h3>
            <p className={`text-xs sm:text-sm text-[#5B6B7E] ${nepaliClass}`}>
              {resolvedModernSubtitle}
            </p>
          </div>

          {/* Controls Bar: Sector Filter Chips + With Photo / No Photo Segmented Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="group"
              aria-label={g.sectorFilterAria}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 min-w-0"
            >
              <button
                type="button"
                aria-pressed={selectedSector === 'all'}
                onClick={() => setSelectedSector('all')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                  selectedSector === 'all'
                    ? 'bg-[#1E4E8C] text-white shadow-xs'
                    : 'bg-white border border-primary-line text-[#1F2A37] hover:border-[#2F73BF] hover:bg-[#EAF3FC]/50'
                }`}
              >
                {g.allSectors}
              </button>

              {modernSectors.map((sector) => {
                const active = selectedSector === sector.id;
                const label = g.sectors[sector.id];
                return (
                  <button
                    key={sector.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedSector(sector.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                      active
                        ? 'bg-[#1E4E8C] text-white shadow-xs'
                        : 'bg-white border border-primary-line text-[#1F2A37] hover:border-[#2F73BF] hover:bg-[#EAF3FC]/50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label={g.photoFilterAria}
              className="inline-flex items-center p-1 rounded-xl bg-[#EAF3FC] border border-primary-line shrink-0 self-start lg:self-auto"
            >
              <button
                type="button"
                aria-pressed={withPhoto}
                onClick={() => setPhotoMode('with')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                  withPhoto
                    ? 'bg-white text-[#1E4E8C] shadow-xs'
                    : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
                }`}
              >
                <Image className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{g.withPhoto}</span>
              </button>
              <button
                type="button"
                aria-pressed={!withPhoto}
                onClick={() => setPhotoMode('without')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                  !withPhoto
                    ? 'bg-white text-[#1E4E8C] shadow-xs'
                    : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
                }`}
              >
                <ImageOff className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{g.noPhoto}</span>
              </button>
            </div>
          </div>

          {overridesLoading ? (
            renderSkeletonGrid(Math.min(8, Math.max(4, modernCards.length)))
          ) : modernCards.length === 0 ? (
            <EmptyState
              variant="search"
              title={g.emptyTitle}
              description={g.emptyBody}
              actionLabel={g.resetFilters}
              onAction={() => setSelectedSector('all')}
              langClass={nepaliClass}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {modernCards.map((card, idx) => renderGalleryCard(card, idx))}
            </div>
          )}
        </div>
      )}
    </section>
  );
});
