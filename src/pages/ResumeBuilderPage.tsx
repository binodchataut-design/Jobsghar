import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, FileText, Landmark } from 'lucide-react';
import type { CvDocumentData } from '../types/cv';
import { getCvFaqs, getCvWritingTips, getGovernmentJobTips } from '../lib/cvGuide';
import { loadResumeBaseFonts } from '../lib/cvFonts';
import { isCvEditorEmpty } from '../lib/cvSamples';
import { ICON_TONE_META } from '../lib/iconTones';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { CvFullPreviewModal } from '../components/cv/CvFullPreviewModal';
import {
  CvTemplateGallery,
  type CvGalleryPreviewPayload,
} from '../components/cv/CvTemplateGallery';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { PageHeader } from '../components/PageHeader';
import { IconPod } from '../components/ui/icon-pod';
import { Button, buttonVariants } from '../components/ui/button';
import { LazyIllustration } from '../components/LazyIllustration';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives';
import { CV_STORAGE_KEY, hydrateSavedCv } from './ResumePrintPage';

const RESUME_BUILDER_INTRO = {
  en: 'Create a clean, employer-ready CV for private jobs, banks, NGOs, and Nepal Loksewa applications completely free in your browser—download as PDF or Word without creating an account.',
  ne: 'जागिर र लोकसेवा तयारीका लागि सफा र पेशेवर सिभी आफ्नै ब्राउजरमा निःशुल्क बनाउनुहोस्। खाता नखोली नै पीडीएफ वा वर्ड फाइलमा सिभी डाउनलोड गर्न सकिन्छ।',
} as const;

export function ResumeBuilderPage() {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].resumeBuilder;
  const g = copy.gallery;
  const common = SITE_COPY[lang].common;

  const [savedDraft, setSavedDraft] = useState<CvDocumentData | null>(null);
  const [startOverConfirmOpen, setStartOverConfirmOpen] = useState(false);
  const [samplePreview, setSamplePreview] = useState<CvGalleryPreviewPayload | null>(null);

  const writingTips = getCvWritingTips(lang);
  const govTips = getGovernmentJobTips(lang);
  const faqs = getCvFaqs(lang);

  // Check for an existing non-empty browser draft after mount (SSR-safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    void loadResumeBaseFonts();
    try {
      const raw = window.localStorage.getItem(CV_STORAGE_KEY);
      if (raw) {
        const loaded = hydrateSavedCv(raw);
        if (loaded && !isCvEditorEmpty(loaded)) {
          setSavedDraft(loaded);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleConfirmStartOver = () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CV_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    setSavedDraft(null);
    setStartOverConfirmOpen(false);
  };

  const handlePreviewSample = useCallback((payload: CvGalleryPreviewPayload) => {
    setSamplePreview(payload);
  }, []);

  const handleUseFromModal = useCallback(() => {
    if (!samplePreview) return;
    const params = new URLSearchParams();
    params.set('template', samplePreview.template);
    params.set('photo', samplePreview.showPhoto ? '1' : '0');
    if (samplePreview.accentHex) {
      params.set('color', samplePreview.accentHex.replace('#', ''));
    }
    if (!savedDraft && samplePreview.loadSampleContent) {
      params.set('sample', samplePreview.sample.id);
    }
    setSamplePreview(null);
    navigate(`/resume-builder/editor?${params.toString()}`);
  }, [samplePreview, savedDraft, navigate]);

  const draftTitle =
    savedDraft?.title?.trim() ||
    savedDraft?.personal.fullName.trim() ||
    copy.workspace.defaultResumeTitle;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-7 space-y-8">
      {/* Gallery Header */}
      <PageHeader
        compact
        icon={<FileText className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        iconTone={ICON_TONE_META.cv.tone}
        title={copy.title}
        subtitle={RESUME_BUILDER_INTRO[lang]}
        illustration={
          <LazyIllustration
            name="resumeHeader"
            eager
            className="!w-[116px] lg:!w-[122px] !h-[92px] [&>svg]:w-full [&>svg]:h-full"
          />
        }
      >
        <p className="text-xs sm:text-sm text-[#5B6B7E]">{g.browserPrivacyLine}</p>
      </PageHeader>

      {/* Continue Saved Draft Banner */}
      {savedDraft && (
        <section
          aria-label={g.continueTitle}
          className="rounded-2xl border border-[#B8D4F2] bg-[#EAF3FC] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[#1E4E8C]">
              {g.continueTitle}
            </h2>
            <p className="text-sm text-ink">{g.continueSubtitle(draftTitle)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/resume-builder/editor"
              className={buttonVariants({ variant: 'primary', className: 'group' })}
            >
              <span>{g.continueBtn}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
            <Button
              type="button"
              variant="danger"
              onClick={() => setStartOverConfirmOpen(true)}
            >
              {g.startOverBtn}
            </Button>
          </div>
        </section>
      )}

      {/* Visual Resume Template Gallery */}
      <CvTemplateGallery
        activeTemplate={savedDraft?.template || 'classic'}
        lang={lang}
        isEditorEmpty={!savedDraft}
        onSelectTemplate={() => {}}
        onPreviewSample={handlePreviewSample}
      />

      {/* Helper Guides & FAQs (SEO & Career Resources) */}
      <section className="pt-5 border-t border-primary-line space-y-8 sm:space-y-10">
        {/* General CV Tips */}
        <div className="space-y-3.5">
          <RevealSection className="space-y-1.5">
            <h2 className="section-title text-[#1E4E8C]">{copy.guideTipsTitle}</h2>
            <p className="muted-text max-w-2xl">{copy.guideTipsSubtitle}</p>
          </RevealSection>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {writingTips.map((tip, idx) => (
              <RevealGridItem key={tip.title} index={idx} className="h-full">
                <article className="ui-card-interactive p-4 sm:p-5 space-y-1.5 h-full">
                  <h3 className="card-title">{tip.title}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{tip.body}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </div>

        {/* Nepal Government Job Prep Guide */}
        <RevealSection className="space-y-3.5 bg-primary-soft rounded-2xl border border-primary-line p-4 sm:p-7">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2.5">
              <IconPod
                size="sm"
                look="soft"
                tone={ICON_TONE_META.government.tone}
                icon={Landmark}
              />
              <h2 className="section-title text-[#1E4E8C]">{copy.govPrepTitle}</h2>
            </div>
            <p className="text-sm sm:text-base text-ink leading-relaxed">{copy.govPrepIntro}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
            {govTips.map((tip, idx) => (
              <RevealGridItem key={tip.title} index={idx} className="h-full">
                <article className="ui-card-interactive p-4 sm:p-5 space-y-1.5 h-full">
                  <h3 className="card-title text-[#1E4E8C]">{tip.title}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{tip.body}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </RevealSection>

        {/* Frequently Asked Questions */}
        <div className="space-y-3.5">
          <RevealSection>
            <h2 className="section-title text-[#1E4E8C]">{copy.faqTitle}</h2>
          </RevealSection>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {faqs.map((faq, idx) => (
              <RevealGridItem key={faq.question} index={idx} className="h-full">
                <article className="bg-primary-soft rounded-2xl border border-primary-line hover:border-[#2F73BF]/50 p-4 sm:p-5 space-y-1.5 h-full transition-colors">
                  <h3 className="card-title">{faq.question}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{faq.answer}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </div>

        {/* Helpful Internal Links */}
        <RevealSection>
          <div className="bg-[#EAF3FC] rounded-2xl border border-[#D4E6FA] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">{copy.bottomCtaTitle}</h2>
              <p className="text-sm text-[#5B6B7E]">{copy.bottomCtaBody}</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to="/jobs" className={buttonVariants({ variant: 'primary' })}>
                <span>{copy.browseJobsCap}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link to="/tenders" className={buttonVariants({ variant: 'secondary' })}>
                <span>{copy.viewTendersBtn}</span>
              </Link>
            </div>
          </div>
        </RevealSection>
      </section>

      <ConfirmDialog
        open={startOverConfirmOpen}
        title={copy.clearConfirmTitle}
        message={copy.clearConfirmMessage}
        confirmLabel={g.startOverBtn}
        cancelLabel={common.cancel}
        onCancel={() => setStartOverConfirmOpen(false)}
        onConfirm={handleConfirmStartOver}
      />

      {samplePreview && (
        <CvFullPreviewModal
          open={Boolean(samplePreview)}
          cv={samplePreview.sampleCv}
          onClose={() => setSamplePreview(null)}
          readOnlySample
          sampleHeaderTitle={samplePreview.title}
          useTemplateLabel={g.useTemplateBtn}
          onUseSampleTemplate={handleUseFromModal}
        />
      )}
    </div>
  );
}
