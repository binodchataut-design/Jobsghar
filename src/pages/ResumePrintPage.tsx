import { useEffect, useState } from 'react';
import { Printer, ArrowLeft } from 'lucide-react';
import type { CvDocumentData } from '../types/cv';
import { createEmptyCvData } from '../lib/cvGuide';
import { normalizeHex } from '../lib/cvColor';
import { CV_TEMPLATES, isKnownCvTemplateId } from '../lib/cvTemplates';
import {
  fetchCvSettings,
  fetchCvTemplateOverrides,
  getEffectiveTemplates,
} from '../lib/cvTemplateStore';
import {
  clampCvFontSizePt,
  ensureCvFontLoaded,
  isKnownCvFontFamilyId,
} from '../lib/cvFonts';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { Link } from '../lib/router';

export const CV_STORAGE_KEY = 'jobsghar_cv_builder_v1';

export function hydrateSavedCv(raw: string): CvDocumentData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CvDocumentData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createEmptyCvData();
    const validTemplate = isKnownCvTemplateId(parsed.template) ? parsed.template : 'classic';
    const validAccentHex = normalizeHex(parsed.accentHex) ?? undefined;
    const validFontSizePt = clampCvFontSizePt(parsed.fontSizePt);
    const validFontFamily = isKnownCvFontFamilyId(parsed.fontFamily)
      ? parsed.fontFamily
      : undefined;
    return {
      ...base,
      ...parsed,
      template: validTemplate,
      accentHex: validAccentHex,
      fontSizePt: validFontSizePt,
      fontFamily: validFontFamily,
      personal: {
        ...base.personal,
        ...(parsed.personal || {}),
      },
      government: {
        ...base.government,
        ...(parsed.government || {}),
        permanentAddress: {
          ...base.government.permanentAddress,
          ...(parsed.government?.permanentAddress || {}),
        },
        temporaryAddress: {
          ...base.government.temporaryAddress,
          ...(parsed.government?.temporaryAddress || {}),
        },
        trainingsDelivered: Array.isArray(parsed.government?.trainingsDelivered)
          ? parsed.government.trainingsDelivered
          : base.government.trainingsDelivered,
        attachments:
          Array.isArray(parsed.government?.attachments) && parsed.government.attachments.length > 0
            ? parsed.government.attachments
            : base.government.attachments,
      },
      experiences: Array.isArray(parsed.experiences) ? parsed.experiences : base.experiences,
      education: Array.isArray(parsed.education) ? parsed.education : base.education,
      skills: Array.isArray(parsed.skills) ? parsed.skills : base.skills,
      languages: Array.isArray(parsed.languages) ? parsed.languages : base.languages,
      trainings: Array.isArray(parsed.trainings) ? parsed.trainings : base.trainings,
      projects: Array.isArray(parsed.projects) ? parsed.projects : base.projects,
      volunteering: Array.isArray(parsed.volunteering) ? parsed.volunteering : base.volunteering,
      references: Array.isArray(parsed.references) ? parsed.references : base.references,
      lineSpacing:
        parsed.lineSpacing === 'compact' ||
        parsed.lineSpacing === 'normal' ||
        parsed.lineSpacing === 'relaxed'
          ? parsed.lineSpacing
          : 'normal',
      title: typeof parsed.title === 'string' ? parsed.title : '',
      sectionOrder: Array.isArray(parsed.sectionOrder)
        ? parsed.sectionOrder.filter((s): s is string => typeof s === 'string')
        : undefined,
    };
  } catch {
    return null;
  }
}

export function ResumePrintPage() {
  const [cv, setCv] = useState<CvDocumentData>(() => createEmptyCvData());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    const hydrateFromStorage = () => {
      let loaded: CvDocumentData | null = null;
      try {
        const raw = window.localStorage.getItem(CV_STORAGE_KEY);
        if (raw) loaded = hydrateSavedCv(raw);
      } catch {
        // Ignore storage access errors
      }
      if (!cancelled && loaded) {
        setCv(loaded);
        void ensureCvFontLoaded(loaded.fontFamily);
        const cleanName = loaded.personal.fullName.trim();
        if (cleanName) {
          document.title = `${cleanName} - CV`;
        }
      } else if (!cancelled) {
        void ensureCvFontLoaded();
      }
      if (!cancelled) setReady(true);
    };

    const timeout = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 1500);
    });

    Promise.race([
      Promise.all([fetchCvTemplateOverrides(), fetchCvSettings()]),
      timeout,
    ])
      .then((res) => {
        if (Array.isArray(res)) {
          const [overrides, cfg] = res;
          getEffectiveTemplates(CV_TEMPLATES, overrides, cfg?.disabledBuiltinTemplateIds);
        }
      })
      .catch(() => {
        // Silent fallback to built-in templates
      })
      .finally(() => {
        hydrateFromStorage();
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const waitForAssetsAndPrint = async () => {
    await ensureCvFontLoaded(cv.fontFamily);
    const imgs = Array.from(document.images || []);
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            })
      )
    );
    window.print();
  };

  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autoprint') !== '1') return;

    let cancelled = false;
    const runAutoPrint = async () => {
      await ensureCvFontLoaded(cv.fontFamily);
      const imgs = Array.from(document.images || []);
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              })
        )
      );
      setTimeout(() => {
        if (!cancelled) {
          window.print();
        }
      }, 300);
    };
    runAutoPrint();

    return () => {
      cancelled = true;
    };
  }, [ready, cv.fontFamily]);

  return (
    <div className="min-h-screen bg-[#F3F7FC] print:bg-white py-6 px-4 print:p-0 print:m-0">
      {/* Non-printing Toolbar */}
      <div className="max-w-[210mm] mx-auto mb-5 bg-white rounded-2xl border border-[#DCE8F6] px-4 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/resume-builder/editor"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to editor</span>
          </Link>
          <p className="text-xs text-[#5B6B7E]">
            A4 paper · 12 mm margins · Choose <strong>Save as PDF</strong> as printer for sharpest selectable text
          </p>
        </div>
        <button
          type="button"
          onClick={waitForAssetsAndPrint}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs font-semibold cursor-pointer transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* Selectable A4 Sheet */}
      <div className="max-w-[210mm] mx-auto bg-white p-[12mm] shadow-[0_8px_28px_rgba(30,78,140,0.08)] print:shadow-none print:p-0 print:max-w-none print:w-full">
        <CvPreviewSheet cv={cv} forExport />
      </div>
    </div>
  );
}
