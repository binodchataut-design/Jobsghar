import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Image, ImageOff, Landmark, LayoutTemplate } from 'lucide-react';
import type { CvDocumentData, CvTemplateId } from '../../types/cv';
import { getCvTemplateDef, type CvTemplateDefinition } from '../../lib/cvTemplates';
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
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { EmptyState } from '../EmptyState';
import { buttonVariants } from '../ui/button';
import { IconPod } from '../ui/icon-pod';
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

type GalleryType = 'modern' | 'government';
type GalleryFilter = 'all' | Exclude<CvSectorId, 'government'>;

/** Cards shown before the "Show more" button. */
const PAGE_SIZE = 8;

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
 * Lightweight lazy-mounted 3:4 miniature preview of CvPreviewSheet.
 * - Renders a clean wireframe on SSR and before scrolled near viewport.
 * - Uses ResizeObserver to fit 794x1123px A4 cleanly to card width without layout shift.
 * - Memoized so typing inside the CV editor never re-renders gallery thumbnails.
 */
const CvMiniA4Preview = React.memo(function CvMiniA4Preview({
  sample,
  lang,
  template,
  withPhoto,
  sampleOverride,
}: {
  sample: CvSectorSample;
  lang: SiteLanguage;
  template: CvTemplateId;
  withPhoto: boolean;
  sampleOverride?: CvSampleOverrideDoc;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldRenderSheet, setShouldRenderSheet] = useState(false);
  const [scale, setScale] = useState(0.22);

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
    return applyCvSampleOverride(built, sampleOverride);
  }, [shouldRenderSheet, sample, lang, template, withPhoto, sampleOverride]);

  const hasSidebar = template === 'modern-photo' || template === 'modern-blue';

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative w-full aspect-[3/4] rounded-lg bg-surface border border-primary-line overflow-hidden pointer-events-none select-none shadow-[0_2px_10px_rgba(30,78,140,0.06)] [content-visibility:auto]"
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
          className="bg-surface box-border"
        >
          <CvPreviewSheet cv={previewCv} forExport decorativePreview />
        </div>
      ) : (
        /* SSR & off-screen crisp wireframe */
        <div className="w-full h-full p-2.5 bg-surface flex gap-2">
          {hasSidebar && (
            <div
              className={`w-[32%] h-full rounded-md p-1.5 space-y-1.5 ${
                template === 'modern-photo' ? 'bg-[#1E4E8C]/90' : 'bg-[#EAF3FC]'
              }`}
            >
              {withPhoto ? (
                <div
                  className={`w-6 h-6 mx-auto rounded-full ${
                    template === 'modern-photo' ? 'bg-white/35' : 'bg-[#2F73BF]/25'
                  }`}
                />
              ) : (
                <div
                  className={`w-5 h-5 mx-auto rounded-md ${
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
            </div>
          )}
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-2 w-2/3 rounded bg-[#1E4E8C]/25" />
            <div className="h-1.5 w-1/2 rounded bg-primary-tint" />
            <div className="h-px w-full bg-[#E2ECF7]" />
            <div className="space-y-1.5 pt-0.5">
              <div className="h-1.5 w-full rounded bg-[#EAF3FC]" />
              <div className="h-1.5 w-5/6 rounded bg-[#EAF3FC]" />
              <div className="h-1.5 w-4/6 rounded bg-[#EAF3FC]" />
            </div>
            <div className="space-y-1.5 pt-1.5">
              <div className="h-1.5 w-1/3 rounded bg-[#2F73BF]/25" />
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
  governmentRequest = 0,
}: {
  activeTemplate: CvTemplateId;
  lang: SiteLanguage;
  isEditorEmpty: boolean;
  onSelectTemplate: (selection: CvGallerySelection) => void;
  onPreviewSample: (payload: CvGalleryPreviewPayload) => void;
  /** Increase this number to switch the gallery to government templates */
  governmentRequest?: number;
}) {
  const rb = SITE_COPY[lang].resumeBuilder;
  const g = rb.gallery;
  const nepaliClass = lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : '';

  const [templateType, setTemplateType] = useState<GalleryType>('modern');
  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [photoMode, setPhotoMode] = useState<'with' | 'without'>('with');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  const {
    templates: effectiveTemplates,
    settings: cvSettings,
    samples: cvSamples,
    loading: overridesLoading,
  } = useEffectiveCvTemplates();

  const withPhoto = photoMode === 'with';

  useEffect(() => {
    if (governmentRequest > 0) setTemplateType('government');
  }, [governmentRequest]);

  // Allow direct links such as /resume-builder?type=government (read after mount: SSR-safe)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('type') === 'government') {
      setTemplateType('government');
    }
  }, []);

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
    if (activeFilter === 'all') {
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

    const sectorSample = CV_SECTOR_SAMPLES.find((s) => s.sector === activeFilter);
    if (!sectorSample) return [];

    return getModernTemplatesForSector(sectorSample, modernTemplates).map((tpl) => ({
      id: `${sectorSample.id}-${tpl}`,
      sample: sectorSample,
      template: tpl,
      isRecommended:
        tpl === sectorSample.recommendedTemplate ||
        getCvTemplateDef(tpl).sectors.includes(activeFilter),
    }));
  }, [activeFilter, modernTemplates]);

  const visibleCards = templateType === 'government' ? govCards : modernCards;
  const shownCards = showAll ? visibleCards : visibleCards.slice(0, PAGE_SIZE);
  const hiddenCount = visibleCards.length - shownCards.length;

  // Determine which single card shows the "Selected" highlight
  const highlightedCardId = useMemo(() => {
    // Nothing is "selected" until the visitor has a CV in progress
    if (isEditorEmpty) return null;
    if (selectedCardId) {
      const exact = visibleCards.find((c) => c.id === selectedCardId && c.template === activeTemplate);
      if (exact) return exact.id;
    }
    const firstMatch = visibleCards.find((c) => c.template === activeTemplate);
    return firstMatch ? firstMatch.id : null;
  }, [visibleCards, selectedCardId, activeTemplate, isEditorEmpty]);

  const filterChips = useMemo<Array<{ id: GalleryFilter; label: string }>>(
    () => [
      { id: 'all', label: rb.workspace.allTemplates },
      ...modernSectors.map((sector) => ({
        id: sector.id as GalleryFilter,
        label: g.sectors[sector.id],
      })),
    ],
    [rb.workspace.allTemplates, g.sectors, modernSectors]
  );

  const getTemplateDisplay = (tpl: CvTemplateId) =>
    resolveTemplateDisplayText(getCvTemplateDef(tpl), lang, rb.templates);

  const buildEditorHref = (card: GalleryCardItem): string => {
    const tplDef = getCvTemplateDef(card.template);
    const params = new URLSearchParams();
    params.set('template', card.template);
    params.set('photo', tplDef.group === 'government' || (tplDef.supportsPhoto && withPhoto) ? '1' : '0');
    return `/resume-builder/editor?${params.toString()}`;
  };

  const handleUseCard = (card: GalleryCardItem) => {
    setSelectedCardId(card.id);
    onSelectTemplate({
      template: card.template,
      showPhoto: withPhoto,
      sample: card.sample,
      loadSampleContent: false,
    });
  };

  const handlePreviewCard = (card: GalleryCardItem) => {
    const tplDef = getCvTemplateDef(card.template);
    const effectivePhoto = tplDef.group === 'government' ? true : tplDef.supportsPhoto && withPhoto;
    const built = buildSamplePreviewCv(card.sample, lang, card.template, effectivePhoto, false);
    const sampleCv = applyCvSampleOverride(built, cvSamples[`${card.sample.sector}_${lang}`]);
    const jobTitle = card.sample.jobTitle[lang];
    const tplLabel = getTemplateDisplay(card.template).label;
    onPreviewSample({
      sampleCv,
      title: `${jobTitle} — ${tplLabel}`,
      template: card.template,
      showPhoto: effectivePhoto,
      sample: card.sample,
      loadSampleContent: isEditorEmpty,
    });
  };

  const resolvedGalleryTitle = cvSettings?.galleryTitle?.[lang]?.trim() || g.title;
  const resolvedAtsTip = cvSettings?.atsTip?.[lang]?.trim() || g.atsTipLine;
  const resolvedGovTitle = cvSettings?.governmentCard?.title?.[lang]?.trim() || g.govGroupTitle;
  const resolvedModernTitle = cvSettings?.modernCard?.title?.[lang]?.trim() || g.modernGroupTitle;

  const renderSkeletonGrid = (count: number) => (
    <div
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`tpl-skeleton-${idx}`}
          className="h-full flex flex-col bg-surface rounded-2xl border border-primary-line p-2.5 sm:p-3.5 shadow-[0_4px_18px_rgba(30,78,140,0.04)] animate-pulse motion-reduce:animate-none"
        >
          <div className="bg-[#F6FAFE] rounded-xl p-1.5 sm:p-2 border border-[#EAF3FC]">
            <div className="w-full aspect-[3/4] rounded-lg bg-[#EBF3FC]" />
          </div>
          <div className="mt-2.5 space-y-2 flex-1">
            <div className="h-4 w-3/4 rounded bg-[#E2ECF7]" />
            <div className="h-5 w-24 rounded-full bg-[#EAF3FC]" />
          </div>
          <div className="mt-2.5">
            <div className="h-11 w-full rounded-xl bg-primary-tint" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <section aria-labelledby="cv-template-gallery-heading" className="space-y-4 print:hidden">
      {/* Step 1: choose the CV type */}
      <div
        role="group"
        aria-label={resolvedGalleryTitle}
        className="grid grid-cols-2 gap-2 sm:gap-3 max-w-xl mx-auto"
      >
        {(
          [
            {
              id: 'modern',
              label: resolvedModernTitle,
              hint: lang === 'ne' ? 'निजी, बैंक, एनजीओ' : 'Private, bank, NGO',
              Icon: LayoutTemplate,
            },
            {
              id: 'government',
              label: resolvedGovTitle,
              hint: lang === 'ne' ? 'नेपाली सरकारी ढाँचा' : 'Nepali government format',
              Icon: Landmark,
            },
          ] as const
        ).map(({ id, label, hint, Icon: TypeIcon }) => {
          const selected = templateType === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setTemplateType(id);
                setShowAll(false);
              }}
              className={`flex flex-col items-center justify-center gap-1 text-center rounded-2xl border-2 px-2 py-3 min-h-[92px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                selected
                  ? 'bg-primary-soft border-primary text-primary'
                  : 'bg-surface border-primary-line text-ink hover:border-primary/50'
              }`}
            >
              <IconPod size="md" look="soft" tone="blue" icon={TypeIcon} />
              <span className="text-sm font-bold leading-snug">{label}</span>
              <span className="text-xs text-[#5B6B7E] leading-snug">{hint}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Heading + Photo Preference */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h2
            id="cv-template-gallery-heading"
            className={`inline-flex items-center gap-2 font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] ${
              lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
            }`}
          >
            <span>{resolvedGalleryTitle}</span>
          </h2>
          <p className={`text-xs text-[#5B6B7E] ${nepaliClass}`}>{resolvedAtsTip}</p>
        </div>

        {templateType === 'modern' && (
        <div
          role="group"
          aria-label={g.photoFilterAria}
          className="inline-flex items-center p-1 rounded-xl bg-[#EAF3FC] border border-primary-line shrink-0 self-start sm:self-auto"
        >
          <button
            type="button"
            aria-pressed={withPhoto}
            onClick={() => setPhotoMode('with')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
              withPhoto
                ? 'bg-surface text-[#1E4E8C] shadow-xs'
                : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
            }`}
          >
            <Image className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{g.withPhoto}</span>
          </button>
          <button
            type="button"
            aria-pressed={!withPhoto}
            onClick={() => setPhotoMode('without')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
              !withPhoto
                ? 'bg-surface text-[#1E4E8C] shadow-xs'
                : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
            }`}
          >
            <ImageOff className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{g.noPhoto}</span>
          </button>
        </div>
        )}
      </div>

      {/* Sticky Single-Select Filter Chip Bar (job field, modern templates only) */}
      {templateType === 'modern' && (
      <div
        role="group"
        aria-label={g.sectorFilterAria}
        className="sticky top-[61px] md:top-[69px] z-20 glass-chrome border-y sm:border sm:rounded-2xl -mx-4 px-4 sm:mx-0 sm:px-3 py-2"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {filterChips.map((chip) => {
            const selected = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setActiveFilter(chip.id);
                  setShowAll(false);
                }}
                className={`inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-full border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${nepaliClass} ${
                  selected
                    ? 'bg-primary border-primary text-on-primary shadow-xs'
                    : 'bg-surface border-primary-line text-ink hover:bg-primary-soft hover:border-primary/50'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Template Grid: 2 cols on phones (12px gap), 3-4 cols on desktop */}
      {overridesLoading ? (
        renderSkeletonGrid(8)
      ) : visibleCards.length === 0 ? (
        <EmptyState
          variant="search"
          title={g.emptyTitle}
          description={g.emptyBody}
          actionLabel={g.resetFilters}
          onAction={() => setActiveFilter('all')}
          langClass={nepaliClass}
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {shownCards.map((card) => {
            const isSelected = highlightedCardId === card.id;
            const jobTitle = card.sample.jobTitle[lang];
            const tplDisplay = getTemplateDisplay(card.template);
            const tplLabel = tplDisplay.label;
            const tplDef = getCvTemplateDef(card.template);
            const effectiveWithPhoto =
              tplDef.group === 'government' ? true : tplDef.supportsPhoto && withPhoto;
            const editorHref = buildEditorHref(card);
            const previewAria =
              lang === 'ne' ? `${tplLabel} — ${g.previewBtn}` : `${g.previewBtn} ${tplLabel}`;

            return (
              <article
                key={card.id}
                aria-label={g.cardAriaLabel(jobTitle, tplLabel)}
                className={`h-full flex flex-col justify-between gap-2.5 bg-surface rounded-2xl border p-2.5 sm:p-3.5 shadow-[0_4px_18px_rgba(30,78,140,0.06)] transition-all duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${
                  isSelected
                    ? 'border-[#2F73BF] ring-2 ring-[#2F73BF]/85 shadow-[0_8px_24px_rgba(47,115,191,0.14)]'
                    : 'border-primary-line hover:border-[#B8D4F2] hover:shadow-[0_8px_24px_rgba(30,78,140,0.1)]'
                }`}
              >
                <div className="space-y-2 min-w-0">
                  {/* Clickable 3:4 Lazy Thumbnail -> opens existing CvFullPreviewModal */}
                  <button
                    type="button"
                    onClick={() => handlePreviewCard(card)}
                    aria-label={previewAria}
                    className="relative block w-full text-left bg-[#F6FAFE] rounded-xl p-1.5 sm:p-2 border border-[#EAF3FC] hover:border-[#2F73BF] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
                  >
                    <CvMiniA4Preview
                      sample={card.sample}
                      lang={lang}
                      template={card.template}
                      withPhoto={effectiveWithPhoto}
                      sampleOverride={cvSamples[`${card.sample.sector}_${lang}`]}
                    />
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute top-3 right-3 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2F73BF] text-white shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
                      </span>
                    )}
                  </button>

                  {/* Template Name (one line, truncated) + Small Group Chip */}
                  <div className="space-y-1 min-w-0">
                    <h3
                      title={tplLabel}
                      className={`font-heading text-sm font-bold text-ink truncate ${
                        lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                      }`}
                    >
                      {tplLabel}
                    </h3>
                  </div>
                </div>

                {/* ONE primary button (min 44px) */}
                <Link
                  to={editorHref}
                  onClick={() => handleUseCard(card)}
                  className={buttonVariants({
                    variant: 'primary',
                    className: `w-full min-h-[44px] h-auto px-3 py-2 text-xs sm:text-sm whitespace-normal text-center leading-snug ${nepaliClass}`,
                  })}
                >
                  {g.useTemplateBtn}
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {!overridesLoading && hiddenCount > 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={buttonVariants({
              variant: 'secondary',
              className: `min-h-[44px] w-full sm:w-auto ${nepaliClass}`,
            })}
          >
            {lang === 'ne' ? `थप टेम्प्लेट हेर्नुहोस् (${hiddenCount})` : `Show more templates (${hiddenCount})`}
          </button>
        </div>
      )}
    </section>
  );
});
