import React, { useState, useEffect, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  Settings,
  Home,
  FileText,
  Eye,
  Edit3,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Save,
  Megaphone,
  ExternalLink,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import type {
  AnnouncementColor,
  HomeSectionKey,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
} from '../../types/portal';
import {
  AD_PLACEMENT_META,
  ANNOUNCEMENT_COLOR_STYLES,
  DEFAULT_HOME_SECTION_ORDER,
  DEFAULT_SITE_PAGES,
  DEFAULT_SITE_SETTINGS,
  HOME_SECTION_LABELS,
  SITE_PAGE_LABELS,
  SITE_PAGE_SLUGS,
  mergeSitePage,
  mergeSiteSettings,
} from '../../lib/siteDefaults';
import {
  describeFirestoreFailure,
  saveSitePageAdmin,
  saveSiteSettingsAdmin,
} from '../../lib/firebase';
import { BlogArticleBody } from '../../lib/blogRenderer';
import { formatDualDate } from '../../lib/bsDate';
import { isValidAdsensePublisherId, isValidAdsenseSlotId } from '../AdSlot';
import { isValidGaMeasurementId } from '../../lib/analytics';
import { ConfirmDialog } from './ConfirmDialog';

export type PagesSubTab = 'settings' | 'home' | 'ads' | SitePageSlug;

const VERIFICATION_CODE_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;

const SOCIAL_FIELDS: Array<{
  key: 'facebookUrl' | 'instagramUrl' | 'tiktokUrl' | 'linkedinUrl' | 'whatsappUrl';
  label: string;
  placeholder: string;
}> = [
  {
    key: 'facebookUrl',
    label: 'Facebook URL (optional)',
    placeholder: 'https://facebook.com/jobsghar',
  },
  {
    key: 'instagramUrl',
    label: 'Instagram URL (optional)',
    placeholder: 'https://instagram.com/jobsghar',
  },
  {
    key: 'tiktokUrl',
    label: 'TikTok URL (optional)',
    placeholder: 'https://tiktok.com/@jobsghar',
  },
  {
    key: 'linkedinUrl',
    label: 'LinkedIn URL (optional)',
    placeholder: 'https://linkedin.com/company/jobsghar',
  },
  {
    key: 'whatsappUrl',
    label: 'WhatsApp Link (optional)',
    placeholder: 'https://wa.me/9779800000000',
  },
];

const HOME_SECTION_TOGGLE_KEY: Record<HomeSectionKey, keyof SiteSettings> = {
  categories: 'homeShowCategories',
  why: 'homeShowWhy',
  latestJobs: 'homeShowLatestJobs',
  latestTenders: 'homeShowLatestTenders',
  blogHighlights: 'homeShowBlogHighlights',
  resumeBanner: 'homeShowResumeBanner',
  postJobBanner: 'homeShowPostJobBanner',
  closingCta: 'homeShowClosingCta',
};

function isValidHttpsOrEmpty(val?: string): boolean {
  const trimmed = (val || '').trim();
  if (!trimmed) return true;
  return /^https:\/\/[^\s<>"]+$/.test(trimmed) && trimmed.length <= 300;
}

function isValidAnnouncementLinkOrEmpty(val?: string): boolean {
  const trimmed = (val || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 300) return false;
  return /^https:\/\/[^\s<>"]+$/.test(trimmed) || /^\/[a-zA-Z0-9\-/_?=&%#]*$/.test(trimmed);
}

export function PagesSettingsPanel({
  user,
  siteSettings,
  sitePages,
  subTab,
  onChangeSubTab,
  onSavedSettings,
  onSavedPage,
  cmsLoadWarning,
}: {
  user: User;
  siteSettings: SiteSettings;
  sitePages: Record<SitePageSlug, SitePageContent>;
  subTab: PagesSubTab;
  onChangeSubTab: (next: PagesSubTab) => void;
  onSavedSettings: (updated: SiteSettings, message: string) => void;
  onSavedPage: (updated: SitePageContent, message: string) => void;
  cmsLoadWarning?: string | null;
}) {
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(() =>
    mergeSiteSettings(siteSettings)
  );
  const [pageDrafts, setPageDrafts] = useState<Record<SitePageSlug, SitePageContent>>(() => ({
    about: mergeSitePage('about', sitePages.about),
    contact: mergeSitePage('contact', sitePages.contact),
    privacy: mergeSitePage('privacy', sitePages.privacy),
    terms: mergeSitePage('terms', sitePages.terms),
  }));

  const [pageViewMode, setPageViewMode] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const pageBodyRef = useRef<HTMLTextAreaElement | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    busyLabel: string;
    variant: 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    setSettingsDraft(mergeSiteSettings(siteSettings));
  }, [siteSettings]);

  useEffect(() => {
    setPageDrafts({
      about: mergeSitePage('about', sitePages.about),
      contact: mergeSitePage('contact', sitePages.contact),
      privacy: mergeSitePage('privacy', sitePages.privacy),
      terms: mergeSitePage('terms', sitePages.terms),
    });
  }, [sitePages]);

  const activePageSlug: SitePageSlug | null =
    subTab === 'about' || subTab === 'contact' || subTab === 'privacy' || subTab === 'terms'
      ? subTab
      : null;

  const updateSettingsField = <K extends keyof SiteSettings>(
    field: K,
    value: SiteSettings[K]
  ) => {
    setSettingsDraft((prev) => ({ ...prev, [field]: value }));
  };

  const updatePageField = <K extends keyof SitePageContent>(
    slug: SitePageSlug,
    field: K,
    value: SitePageContent[K]
  ) => {
    setPageDrafts((prev) => ({
      ...prev,
      [slug]: { ...prev[slug], [field]: value },
    }));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= settingsDraft.homeSectionOrder.length) return;
    const nextOrder = [...settingsDraft.homeSectionOrder];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    updateSettingsField('homeSectionOrder', nextOrder);
  };

  const validateSettings = (): string[] => {
    const errs: string[] = [];
    if (settingsDraft.siteName.trim().length < 2 || settingsDraft.siteName.trim().length > 80) {
      errs.push('Site name must be between 2 and 80 characters.');
    }
    if (settingsDraft.logoText.trim().length < 2 || settingsDraft.logoText.trim().length > 60) {
      errs.push('Logo text must be between 2 and 60 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settingsDraft.contactEmail.trim())) {
      errs.push('Please enter a valid contact email address.');
    }
    if (
      settingsDraft.contactPhone?.trim() &&
      (settingsDraft.contactPhone.trim().length < 7 ||
        settingsDraft.contactPhone.trim().length > 30 ||
        !/^[0-9+()\-\s]+$/.test(settingsDraft.contactPhone.trim()))
    ) {
      errs.push('Contact phone may contain only digits, +, spaces, parentheses, and hyphens (7–30 chars).');
    }
    if (settingsDraft.contactAddress.trim().length < 2) {
      errs.push('Please enter a contact address.');
    }
    if (settingsDraft.copyrightText.trim().length < 2) {
      errs.push('Please enter copyright text.');
    }
    for (const s of SOCIAL_FIELDS) {
      if (!isValidHttpsOrEmpty(settingsDraft[s.key])) {
        errs.push(`${s.label.replace(' (optional)', '')} must start with https:// when filled.`);
      }
    }
    if (settingsDraft.announcementEnabled) {
      if ((settingsDraft.announcementText || '').trim().length < 3) {
        errs.push('Announcement banner is turned ON — please enter banner text (at least 3 characters).');
      }
    }
    if (!isValidAnnouncementLinkOrEmpty(settingsDraft.announcementLink)) {
      errs.push('Announcement link must start with https:// or be an internal path like /jobs.');
    }
    if (settingsDraft.homeHeroHeadline.trim().length < 3) {
      errs.push('Home hero headline must be at least 3 characters.');
    }
    if (settingsDraft.homePostJobHeadline.trim().length < 2 || settingsDraft.homePostJobCtaText.trim().length < 2) {
      errs.push('Post a job section headline and button text are required.');
    }
    if (settingsDraft.homeResumeHeadline.trim().length < 2 || settingsDraft.homeResumeCtaText.trim().length < 2) {
      errs.push('Resume Builder banner headline and button text are required.');
    }

    const pubId = (settingsDraft.adsensePublisherId || '').trim();
    if (pubId && !isValidAdsensePublisherId(pubId)) {
      errs.push(
        'AdSense Publisher ID must follow ca-pub-1234567890123456 (ca-pub- followed by 16 digits).'
      );
    }
    if (settingsDraft.adsEnabled && !isValidAdsensePublisherId(pubId)) {
      errs.push(
        'Enter a valid AdSense Publisher ID (ca-pub-1234567890123456) before turning Google AdSense ON.'
      );
    }
    for (const meta of AD_PLACEMENT_META) {
      const slotVal = String(settingsDraft[meta.settingsField] || '').trim();
      if (slotVal && !isValidAdsenseSlotId(slotVal)) {
        errs.push(`${meta.label} slot ID must be 6 to 20 digits (numbers only).`);
      }
    }

    const gaId = (settingsDraft.gaMeasurementId || '').trim();
    if (gaId && !isValidGaMeasurementId(gaId)) {
      errs.push('GA4 Measurement ID must look like G-XXXXXXXXXX.');
    }
    if (settingsDraft.analyticsEnabled && !isValidGaMeasurementId(gaId)) {
      errs.push('Enter a valid GA4 Measurement ID (G-XXXXXXXXXX) before turning Analytics ON.');
    }

    const gscCode = (settingsDraft.googleSiteVerification || '').trim();
    if (gscCode && !VERIFICATION_CODE_REGEX.test(gscCode)) {
      errs.push(
        'Google Search Console verification code must be 10–120 characters (only letters, numbers, "-" or "_"; paste only the content value).'
      );
    }
    const bingCode = (settingsDraft.bingSiteVerification || '').trim();
    if (bingCode && !VERIFICATION_CODE_REGEX.test(bingCode)) {
      errs.push(
        'Bing Webmaster verification code must be 10–120 characters (only letters, numbers, "-" or "_"; paste only the content value).'
      );
    }

    return errs;
  };

  const executeSaveSettings = async (draftToSave: SiteSettings, successMsg: string) => {
    setSaving(true);
    setErrors([]);
    try {
      const saved = await saveSiteSettingsAdmin(draftToSave, user);
      setSettingsDraft(saved);
      onSavedSettings(saved, successMsg);
    } catch (err) {
      const info = describeFirestoreFailure(err, 'admin');
      setErrors([`${info.reason} (${info.technicalLine})`]);
    } finally {
      setSaving(false);
      setConfirmState(null);
    }
  };

  const handleSaveSettingsSubmit = async (
    e: React.FormEvent,
    mode: 'settings' | 'home' | 'ads'
  ) => {
    e.preventDefault();
    const errs = validateSettings();
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }

    const removedReasons: string[] = [];
    if (mode === 'home') {
      const turnedOff = DEFAULT_HOME_SECTION_ORDER.filter((sec) => {
        const key = HOME_SECTION_TOGGLE_KEY[sec];
        return Boolean(siteSettings[key]) && !Boolean(settingsDraft[key]);
      });
      if (turnedOff.length > 0) {
        removedReasons.push(
          `hides ${turnedOff.map((k) => HOME_SECTION_LABELS[k].title).join(', ')}`
        );
      }
      if (siteSettings.homeHeroDescription.trim().length > 30 && !settingsDraft.homeHeroDescription.trim()) {
        removedReasons.push('clears the hero description');
      }
    } else if (mode === 'ads') {
      if (siteSettings.adsEnabled && !settingsDraft.adsEnabled) {
        removedReasons.push('turns OFF Google AdSense ads across JobsGhar');
      }
      if (siteSettings.analyticsEnabled && !settingsDraft.analyticsEnabled) {
        removedReasons.push('turns OFF Google Analytics tracking');
      }
    } else {
      if (siteSettings.announcementEnabled && !settingsDraft.announcementEnabled) {
        removedReasons.push('turns off the announcement banner');
      }
      if (siteSettings.tagline.trim().length > 5 && !settingsDraft.tagline.trim()) {
        removedReasons.push('clears the site tagline');
      }
    }

    const successMsg =
      mode === 'home'
        ? 'Home page content and section layout saved.'
        : mode === 'ads'
          ? 'Ads, Analytics, and verification settings saved.'
          : 'Site settings saved and live across JobsGhar.';

    if (removedReasons.length > 0) {
      setConfirmState({
        title: 'Save changes that hide or turn off features?',
        message: `This update ${removedReasons.join(' and ')}. Visitors will immediately see the updated site. Continue?`,
        confirmLabel: 'Yes, save changes',
        busyLabel: 'Saving...',
        variant: 'warning',
        action: () => executeSaveSettings(settingsDraft, successMsg),
      });
      return;
    }

    await executeSaveSettings(settingsDraft, successMsg);
  };

  const handleResetAdsSettings = () => {
    setConfirmState({
      title: 'Reset Ads, Analytics & verification settings?',
      message:
        'This turns OFF AdSense, Ad Preview Mode, and Google Analytics, and clears all Publisher, Slot, GA4, and Search Console/Bing verification IDs.',
      confirmLabel: 'Yes, turn off & clear',
      busyLabel: 'Resetting...',
      variant: 'warning',
      action: async () => {
        const next: SiteSettings = {
          ...settingsDraft,
          adsEnabled: false,
          adPreviewMode: false,
          adsensePublisherId: '',
          adSlotHomeBanner: '',
          adSlotJobsListFeed: '',
          adSlotJobDetailSidebar: '',
          adSlotJobDetailAfterDesc: '',
          adSlotTendersFeed: '',
          adSlotResumeSidebar: '',
          adSlotResumeReady: '',
          adSlotBlogMiddle: '',
          adSlotBlogEnd: '',
          adSlotBlogListFeed: '',
          analyticsEnabled: false,
          gaMeasurementId: '',
          googleSiteVerification: '',
          bingSiteVerification: '',
        };
        await executeSaveSettings(next, 'Ads, Analytics, and verification settings reset.');
      },
    });
  };

  const handleResetGeneralSettings = () => {
    setConfirmState({
      title: 'Reset site settings to defaults?',
      message:
        'This restores the default JobsGhar brand name, Kathmandu contact info, footer copy, and turns off the announcement banner (your Home Page layout settings stay intact).',
      confirmLabel: 'Yes, reset settings',
      busyLabel: 'Resetting...',
      variant: 'warning',
      action: async () => {
        const next: SiteSettings = {
          ...settingsDraft,
          siteName: DEFAULT_SITE_SETTINGS.siteName,
          tagline: DEFAULT_SITE_SETTINGS.tagline,
          logoText: DEFAULT_SITE_SETTINGS.logoText,
          contactEmail: DEFAULT_SITE_SETTINGS.contactEmail,
          contactPhone: DEFAULT_SITE_SETTINGS.contactPhone,
          contactAddress: DEFAULT_SITE_SETTINGS.contactAddress,
          facebookUrl: '',
          instagramUrl: '',
          tiktokUrl: '',
          linkedinUrl: '',
          whatsappUrl: '',
          footerText: DEFAULT_SITE_SETTINGS.footerText,
          copyrightText: DEFAULT_SITE_SETTINGS.copyrightText,
          announcementEnabled: false,
          announcementText: '',
          announcementLink: '',
          announcementColor: 'blue',
        };
        await executeSaveSettings(next, 'Site settings reset to default values.');
      },
    });
  };

  const handleResetHomeSettings = () => {
    setConfirmState({
      title: 'Reset Home Page content & order to defaults?',
      message:
        'This restores the original hero copy, Search helper text, Resume Builder banner, Post a Job section, and turns all 7 home sections back ON in their default order.',
      confirmLabel: 'Yes, reset Home Page',
      busyLabel: 'Resetting...',
      variant: 'warning',
      action: async () => {
        const next: SiteSettings = {
          ...settingsDraft,
          homeHeroHeadline: DEFAULT_SITE_SETTINGS.homeHeroHeadline,
          homeHeroSubheadline: DEFAULT_SITE_SETTINGS.homeHeroSubheadline,
          homeHeroDescription: DEFAULT_SITE_SETTINGS.homeHeroDescription,
          homeSearchHelperText: DEFAULT_SITE_SETTINGS.homeSearchHelperText,
          homePostJobHeadline: DEFAULT_SITE_SETTINGS.homePostJobHeadline,
          homePostJobBody: DEFAULT_SITE_SETTINGS.homePostJobBody,
          homePostJobCtaText: DEFAULT_SITE_SETTINGS.homePostJobCtaText,
          homeResumeEyebrow: DEFAULT_SITE_SETTINGS.homeResumeEyebrow,
          homeResumeHeadline: DEFAULT_SITE_SETTINGS.homeResumeHeadline,
          homeResumeBody: DEFAULT_SITE_SETTINGS.homeResumeBody,
          homeResumeCtaText: DEFAULT_SITE_SETTINGS.homeResumeCtaText,
          homeClosingCtaHeadline: DEFAULT_SITE_SETTINGS.homeClosingCtaHeadline,
          homeClosingCtaSubtitle: DEFAULT_SITE_SETTINGS.homeClosingCtaSubtitle,
          homeSectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
          homeShowCategories: true,
          homeShowWhy: true,
          homeShowLatestJobs: true,
          homeShowLatestTenders: true,
          homeShowBlogHighlights: true,
          homeShowResumeBanner: true,
          homeShowPostJobBanner: true,
          homeShowClosingCta: true,
        };
        await executeSaveSettings(next, 'Home Page content and layout reset to defaults.');
      },
    });
  };

  const insertPageSnippet = (
    slug: SitePageSlug,
    snippetType: 'h2' | 'h3' | 'bold' | 'bullet' | 'numbered' | 'link'
  ) => {
    const el = pageBodyRef.current;
    const currentBody = pageDrafts[slug].body;
    if (!el) return;
    const start = el.selectionStart ?? currentBody.length;
    const end = el.selectionEnd ?? currentBody.length;
    const selected = currentBody.slice(start, end);
    const before = currentBody.slice(0, start);
    const after = currentBody.slice(end);
    const needLeadingNewline = start > 0 && !before.endsWith('\n') ? '\n' : '';

    let insertText = '';
    let cursorOffset = 0;

    if (snippetType === 'h2') {
      const heading = selected.trim() || 'Section Heading';
      insertText = `${needLeadingNewline}## ${heading}\n`;
      cursorOffset = insertText.length;
    } else if (snippetType === 'h3') {
      const heading = selected.trim() || 'Subheading';
      insertText = `${needLeadingNewline}### ${heading}\n`;
      cursorOffset = insertText.length;
    } else if (snippetType === 'bold') {
      const text = selected || 'bold text';
      insertText = `**${text}**`;
      cursorOffset = selected ? insertText.length : 2;
    } else if (snippetType === 'bullet') {
      if (selected.trim()) {
        insertText = `${needLeadingNewline}${selected
          .split(/\r?\n/)
          .map((l) => (l.trim() ? `- ${l.trim()}` : ''))
          .filter(Boolean)
          .join('\n')}\n`;
      } else {
        insertText = `${needLeadingNewline}- `;
      }
      cursorOffset = insertText.length;
    } else if (snippetType === 'numbered') {
      if (selected.trim()) {
        insertText = `${needLeadingNewline}${selected
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l, idx) => `${idx + 1}. ${l}`)
          .join('\n')}\n`;
      } else {
        insertText = `${needLeadingNewline}1. `;
      }
      cursorOffset = insertText.length;
    } else {
      const label = selected.trim() || 'link text';
      insertText = `[${label}](https://jobsghar.com)`;
      cursorOffset = insertText.length;
    }

    updatePageField(slug, 'body', `${before}${insertText}${after}`);
    setPageViewMode('edit');

    requestAnimationFrame(() => {
      el.focus();
      const pos = start + cursorOffset;
      el.setSelectionRange(pos, pos);
    });
  };

  const executeSavePage = async (pageToSave: SitePageContent, successMsg: string) => {
    setSaving(true);
    setErrors([]);
    try {
      const saved = await saveSitePageAdmin(pageToSave, user);
      setPageDrafts((prev) => ({ ...prev, [saved.slug]: saved }));
      onSavedPage(saved, successMsg);
    } catch (err) {
      const info = describeFirestoreFailure(err, 'admin');
      setErrors([`${info.reason} (${info.technicalLine})`]);
    } finally {
      setSaving(false);
      setConfirmState(null);
    }
  };

  const handleSavePageSubmit = async (e: React.FormEvent, slug: SitePageSlug) => {
    e.preventDefault();
    const draft = pageDrafts[slug];
    const errs: string[] = [];
    if (draft.title.trim().length < 2 || draft.title.trim().length > 140) {
      errs.push('Page title must be between 2 and 140 characters.');
    }
    if (draft.metaDescription.trim().length < 10 || draft.metaDescription.trim().length > 320) {
      errs.push('Meta description must be between 10 and 320 characters.');
    }
    if (draft.body.trim().length < 20 || draft.body.trim().length > 30000) {
      errs.push('Page body must be between 20 and 30,000 characters.');
    }
    if (errs.length > 0) {
      setErrors(errs);
      return;
    }

    const previousLen = sitePages[slug].body.trim().length;
    const nextLen = draft.body.trim().length;
    const substantiallyShortened = previousLen > 120 && nextLen < previousLen * 0.65;

    const msg = `Updated "${draft.title.trim()}" (/${slug}).`;

    if (substantiallyShortened) {
      setConfirmState({
        title: `Save shortened ${SITE_PAGE_LABELS[slug]}?`,
        message: `You removed over 35% of the existing content on /${slug} (${previousLen} → ${nextLen} characters). Confirm to publish these changes live.`,
        confirmLabel: 'Yes, save page',
        busyLabel: 'Saving...',
        variant: 'warning',
        action: () => executeSavePage(draft, msg),
      });
      return;
    }

    await executeSavePage(draft, msg);
  };

  const handleResetPageToDefault = (slug: SitePageSlug) => {
    setConfirmState({
      title: `Reset ${SITE_PAGE_LABELS[slug]} to default?`,
      message: `This replaces your current edits on /${slug} with the original built-in JobsGhar text and saves it immediately.`,
      confirmLabel: 'Yes, reset to default',
      busyLabel: 'Resetting...',
      variant: 'warning',
      action: async () => {
        const def = { ...DEFAULT_SITE_PAGES[slug] };
        await executeSavePage(def, `Reset ${SITE_PAGE_LABELS[slug]} to default copy.`);
      },
    });
  };

  const previewBarStyle = ANNOUNCEMENT_COLOR_STYLES[settingsDraft.announcementColor] || ANNOUNCEMENT_COLOR_STYLES.blue;

  return (
    <div className="space-y-6">
      {cmsLoadWarning && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900">
          {cmsLoadWarning}
        </div>
      )}

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-primary-line">
        <button
          type="button"
          onClick={() => {
            setErrors([]);
            onChangeSubTab('settings');
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
            subTab === 'settings'
              ? 'bg-primary-dark text-white'
              : 'bg-[#F2F7FD] text-primary-dark hover:bg-primary-soft'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Site Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setErrors([]);
            onChangeSubTab('home');
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
            subTab === 'home'
              ? 'bg-primary-dark text-white'
              : 'bg-[#F2F7FD] text-primary-dark hover:bg-primary-soft'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home Page</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setErrors([]);
            onChangeSubTab('ads');
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
            subTab === 'ads'
              ? 'bg-primary-dark text-white'
              : 'bg-[#F2F7FD] text-primary-dark hover:bg-primary-soft'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Ads &amp; Analytics</span>
        </button>

        {SITE_PAGE_SLUGS.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => {
              setErrors([]);
              setPageViewMode('edit');
              onChangeSubTab(slug);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
              subTab === slug
                ? 'bg-primary-dark text-white'
                : 'bg-[#F2F7FD] text-primary-dark hover:bg-primary-soft'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{SITE_PAGE_LABELS[slug]}</span>
          </button>
        ))}
      </div>

      {errors.length > 0 && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
          <p className="text-sm font-semibold text-rose-900">Please fix the following:</p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 space-y-1">
            {errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* SUBTAB 1: SITE SETTINGS */}
      {subTab === 'settings' && (
        <form onSubmit={(e) => handleSaveSettingsSubmit(e, 'settings')} className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-primary-dark">
                Global Site Settings
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                Edit branding, Kathmandu contact details, social links, footer text, and the top announcement banner.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleResetGeneralSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-[#1F2A37] cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to default</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cms-site-name" className="block text-sm font-medium text-[#1F2A37]">
                Site Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="cms-site-name"
                type="text"
                maxLength={80}
                value={settingsDraft.siteName}
                onChange={(e) => updateSettingsField('siteName', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cms-logo-text" className="block text-sm font-medium text-[#1F2A37]">
                Navbar Logo Text <span className="text-rose-600">*</span>
              </label>
              <input
                id="cms-logo-text"
                type="text"
                maxLength={60}
                value={settingsDraft.logoText}
                onChange={(e) => updateSettingsField('logoText', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cms-tagline" className="block text-sm font-medium text-[#1F2A37]">
                Site Tagline
              </label>
              <input
                id="cms-tagline"
                type="text"
                maxLength={160}
                value={settingsDraft.tagline}
                onChange={(e) => updateSettingsField('tagline', e.target.value)}
                placeholder="Nepal's simple job portal"
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cms-email" className="block text-sm font-medium text-[#1F2A37]">
                Contact Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="cms-email"
                type="email"
                maxLength={120}
                value={settingsDraft.contactEmail}
                onChange={(e) => updateSettingsField('contactEmail', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cms-phone" className="block text-sm font-medium text-[#1F2A37]">
                Contact Phone (optional)
              </label>
              <input
                id="cms-phone"
                type="text"
                maxLength={30}
                value={settingsDraft.contactPhone || ''}
                onChange={(e) => updateSettingsField('contactPhone', e.target.value)}
                placeholder="+977-1-4400000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cms-address" className="block text-sm font-medium text-[#1F2A37]">
                Office Address <span className="text-rose-600">*</span>
              </label>
              <input
                id="cms-address"
                type="text"
                maxLength={160}
                value={settingsDraft.contactAddress}
                onChange={(e) => updateSettingsField('contactAddress', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>
          </div>

          {/* Social Links */}
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
            <h3 className="font-heading text-sm font-bold text-primary-dark">
              Social Media Links (shown in Footer when filled)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {SOCIAL_FIELDS.map((item) => (
                <div key={item.key} className="space-y-1">
                  <label
                    htmlFor={`cms-${item.key}`}
                    className="block text-xs font-medium text-[#1F2A37]"
                  >
                    {item.label}
                  </label>
                  <input
                    id={`cms-${item.key}`}
                    type="url"
                    maxLength={300}
                    value={settingsDraft[item.key] || ''}
                    onChange={(e) => updateSettingsField(item.key, e.target.value)}
                    placeholder={item.placeholder}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-xs sm:text-sm focus:outline-none focus:border-primary-hover"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Footer & Copyright */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cms-footer-text" className="block text-sm font-medium text-[#1F2A37]">
                Footer Subtitle Text
              </label>
              <input
                id="cms-footer-text"
                type="text"
                maxLength={300}
                value={settingsDraft.footerText}
                onChange={(e) => updateSettingsField('footerText', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cms-copyright" className="block text-sm font-medium text-[#1F2A37]">
                Copyright Line <span className="text-rose-600">*</span>
              </label>
              <input
                id="cms-copyright"
                type="text"
                maxLength={160}
                value={settingsDraft.copyrightText}
                onChange={(e) => updateSettingsField('copyrightText', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>
          </div>

          {/* Announcement Banner */}
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-primary" />
                <h3 className="font-heading text-sm font-bold text-primary-dark">
                  Top Announcement Banner
                </h3>
              </div>
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1F2A37] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.announcementEnabled}
                  onChange={(e) => updateSettingsField('announcementEnabled', e.target.checked)}
                  className="w-4 h-4 rounded accent-primary-dark"
                />
                <span>{settingsDraft.announcementEnabled ? 'Banner is ON' : 'Banner is OFF'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="cms-ann-text"
                  className="block text-xs font-medium text-[#1F2A37]"
                >
                  Banner Message
                </label>
                <input
                  id="cms-ann-text"
                  type="text"
                  maxLength={240}
                  value={settingsDraft.announcementText || ''}
                  onChange={(e) => updateSettingsField('announcementText', e.target.value)}
                  placeholder="e.g., Employers can now post Nepal vacancies for free!"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cms-ann-link"
                  className="block text-xs font-medium text-[#1F2A37]"
                >
                  Optional Link (/path or https://...)
                </label>
                <input
                  id="cms-ann-link"
                  type="text"
                  maxLength={300}
                  value={settingsDraft.announcementLink || ''}
                  onChange={(e) => updateSettingsField('announcementLink', e.target.value)}
                  placeholder="/post-job"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#1F2A37]">Banner Color</span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ANNOUNCEMENT_COLOR_STYLES) as AnnouncementColor[]).map((colorKey) => {
                  const cfg = ANNOUNCEMENT_COLOR_STYLES[colorKey];
                  const active = settingsDraft.announcementColor === colorKey;
                  return (
                    <button
                      key={colorKey}
                      type="button"
                      onClick={() => updateSettingsField('announcementColor', colorKey)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'border-primary-dark bg-white ring-2 ring-[var(--color-primary-hover)]/30 text-primary-dark'
                          : 'border-primary-line bg-white text-muted'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${cfg.swatchClass}`} />
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {settingsDraft.announcementEnabled && settingsDraft.announcementText?.trim() && (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-muted">Live Banner Preview</span>
                <div className={`rounded-xl border px-4 py-2 text-xs sm:text-sm font-medium text-center ${previewBarStyle.barClass}`}>
                  {settingsDraft.announcementText}
                  {settingsDraft.announcementLink?.trim() ? (
                    <span className="underline ml-2 font-semibold">Learn more &rarr;</span>
                  ) : null}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-3 border-t border-primary-line">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Site Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SUBTAB 2: HOME PAGE CONTENT & ORDER */}
      {subTab === 'home' && (
        <form onSubmit={(e) => handleSaveSettingsSubmit(e, 'home')} className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-primary-dark">
                Home Page Content &amp; Sections
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                Edit the Home hero text, search hint, banners, and choose which sections appear and in what order.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleResetHomeSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-[#1F2A37] cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Home to default</span>
            </button>
          </div>

          {/* Hero Section Text */}
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
            <h3 className="font-heading text-sm font-bold text-primary-dark">Hero &amp; Search Copy</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="home-hero-h1" className="block text-xs font-medium text-[#1F2A37]">
                  Main Hero Headline <span className="text-rose-600">*</span>
                </label>
                <input
                  id="home-hero-h1"
                  type="text"
                  maxLength={140}
                  value={settingsDraft.homeHeroHeadline}
                  onChange={(e) => updateSettingsField('homeHeroHeadline', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="home-hero-sub" className="block text-xs font-medium text-[#1F2A37]">
                  Nepali / Secondary Subheadline
                </label>
                <input
                  id="home-hero-sub"
                  type="text"
                  maxLength={180}
                  value={settingsDraft.homeHeroSubheadline}
                  onChange={(e) => updateSettingsField('homeHeroSubheadline', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm font-nepali focus:outline-none focus:border-primary-hover"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="home-hero-desc" className="block text-xs font-medium text-[#1F2A37]">
                Hero Description Paragraph
              </label>
              <textarea
                id="home-hero-desc"
                rows={2}
                maxLength={400}
                value={settingsDraft.homeHeroDescription}
                onChange={(e) => updateSettingsField('homeHeroDescription', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="home-search-helper" className="block text-xs font-medium text-[#1F2A37]">
                Search Box Helper Text
              </label>
              <input
                id="home-search-helper"
                type="text"
                maxLength={240}
                value={settingsDraft.homeSearchHelperText}
                onChange={(e) => updateSettingsField('homeSearchHelperText', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
              />
            </div>
          </div>

          {/* Resume Builder & Post Job Banners */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-3.5">
              <h3 className="font-heading text-sm font-bold text-primary-dark">
                Resume Builder Banner Copy
              </h3>
              <div className="space-y-1">
                <label htmlFor="home-rb-eye" className="block text-xs font-medium text-[#1F2A37]">
                  Eyebrow Tag
                </label>
                <input
                  id="home-rb-eye"
                  type="text"
                  maxLength={60}
                  value={settingsDraft.homeResumeEyebrow}
                  onChange={(e) => updateSettingsField('homeResumeEyebrow', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="home-rb-head" className="block text-xs font-medium text-[#1F2A37]">
                  Banner Headline <span className="text-rose-600">*</span>
                </label>
                <input
                  id="home-rb-head"
                  type="text"
                  maxLength={140}
                  value={settingsDraft.homeResumeHeadline}
                  onChange={(e) => updateSettingsField('homeResumeHeadline', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="home-rb-body" className="block text-xs font-medium text-[#1F2A37]">
                  Banner Body
                </label>
                <textarea
                  id="home-rb-body"
                  rows={3}
                  maxLength={400}
                  value={settingsDraft.homeResumeBody}
                  onChange={(e) => updateSettingsField('homeResumeBody', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="home-rb-cta" className="block text-xs font-medium text-[#1F2A37]">
                  Button Label <span className="text-rose-600">*</span>
                </label>
                <input
                  id="home-rb-cta"
                  type="text"
                  maxLength={60}
                  value={settingsDraft.homeResumeCtaText}
                  onChange={(e) => updateSettingsField('homeResumeCtaText', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-3.5">
              <h3 className="font-heading text-sm font-bold text-primary-dark">
                &ldquo;Post a job for free&rdquo; Section Copy
              </h3>
              <div className="space-y-1">
                <label htmlFor="home-pj-head" className="block text-xs font-medium text-[#1F2A37]">
                  Section Heading <span className="text-rose-600">*</span>
                </label>
                <input
                  id="home-pj-head"
                  type="text"
                  maxLength={120}
                  value={settingsDraft.homePostJobHeadline}
                  onChange={(e) => updateSettingsField('homePostJobHeadline', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="home-pj-body" className="block text-xs font-medium text-[#1F2A37]">
                  Section Description
                </label>
                <textarea
                  id="home-pj-body"
                  rows={4}
                  maxLength={400}
                  value={settingsDraft.homePostJobBody}
                  onChange={(e) => updateSettingsField('homePostJobBody', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="home-pj-cta" className="block text-xs font-medium text-[#1F2A37]">
                  Button Label <span className="text-rose-600">*</span>
                </label>
                <input
                  id="home-pj-cta"
                  type="text"
                  maxLength={60}
                  value={settingsDraft.homePostJobCtaText}
                  onChange={(e) => updateSettingsField('homePostJobCtaText', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
            </div>
          </div>

          {/* Closing Call-to-Action Banner Copy */}
          <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-3.5">
            <h3 className="font-heading text-sm font-bold text-primary-dark">
              Closing Call-to-Action Banner Copy
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="home-closing-head" className="block text-xs font-medium text-[#1F2A37]">
                  Closing Headline
                </label>
                <input
                  id="home-closing-head"
                  type="text"
                  maxLength={140}
                  value={settingsDraft.homeClosingCtaHeadline || ''}
                  onChange={(e) => updateSettingsField('homeClosingCtaHeadline', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="home-closing-sub" className="block text-xs font-medium text-[#1F2A37]">
                  Closing Subtitle
                </label>
                <input
                  id="home-closing-sub"
                  type="text"
                  maxLength={300}
                  value={settingsDraft.homeClosingCtaSubtitle || ''}
                  onChange={(e) => updateSettingsField('homeClosingCtaSubtitle', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                />
              </div>
            </div>
          </div>

          {/* Section Order & Toggles */}
          <div className="rounded-2xl border border-primary-line bg-white p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="font-heading text-sm font-bold text-primary-dark">
                Home Page Section Order &amp; Visibility
              </h3>
              <p className="text-xs text-muted">
                Move sections up or down and turn individual blocks on or off.
              </p>
            </div>

            <div className="divide-y divide-[#F0F4F9] border border-primary-line rounded-2xl overflow-hidden">
              {settingsDraft.homeSectionOrder.map((sectionKey, index) => {
                const info = HOME_SECTION_LABELS[sectionKey];
                const toggleKey = HOME_SECTION_TOGGLE_KEY[sectionKey];
                const isEnabled = Boolean(settingsDraft[toggleKey]);
                return (
                  <div
                    key={sectionKey}
                    className={`p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isEnabled ? 'bg-white' : 'bg-primary-soft/80 opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-primary-soft text-primary-dark text-xs font-bold tabular-nums shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#1F2A37]">{info.title}</p>
                        <p className="text-xs text-muted">{info.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary-soft border border-primary-line text-xs font-semibold text-primary-dark cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={(e) =>
                            updateSettingsField(
                              toggleKey,
                              e.target.checked as SiteSettings[typeof toggleKey]
                            )
                          }
                          className="w-3.5 h-3.5 accent-primary-dark"
                        />
                        <span>{isEnabled ? 'Shown' : 'Hidden'}</span>
                      </label>

                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveSection(index, -1)}
                        aria-label={`Move ${info.title} up`}
                        className="p-2 rounded-xl bg-primary-soft hover:bg-primary-tint disabled:opacity-40 text-[#1F2A37] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={index === settingsDraft.homeSectionOrder.length - 1}
                        onClick={() => moveSection(index, 1)}
                        aria-label={`Move ${info.title} down`}
                        className="p-2 rounded-xl bg-primary-soft hover:bg-primary-tint disabled:opacity-40 text-[#1F2A37] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-primary-line">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Home Page'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SUBTAB 3: ADS, ANALYTICS & WEBMASTER VERIFICATION */}
      {subTab === 'ads' && (() => {
        const pubMatch = /^ca-pub-([0-9]{16})$/.exec((settingsDraft.adsensePublisherId || '').trim());
        const groups: Array<{
          key: 'listings' | 'job_detail' | 'resume' | 'blog';
          title: string;
        }> = [
          { key: 'listings', title: 'Home, Jobs & Tenders Listings' },
          { key: 'job_detail', title: 'Job Detail Pages' },
          { key: 'resume', title: 'Resume Builder' },
          { key: 'blog', title: 'Blog Guides' },
        ];
        return (
          <form onSubmit={(e) => handleSaveSettingsSubmit(e, 'ads')} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-primary-dark">
                  Ads, Analytics &amp; Verification
                </h2>
                <p className="text-xs sm:text-sm text-muted">
                  Everything stays OFF until you enable it here. Preview boxes are visible only to you when signed in as admin.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleResetAdsSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-[#1F2A37] cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Ads &amp; Analytics</span>
              </button>
            </div>

            {/* Google AdSense & Preview Mode */}
            <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-primary-dark">
                    Google AdSense
                  </h3>
                  <p className="text-xs text-muted">
                    Ads never appear on /admin, /post-job, printable CVs, 404s, empty searches, or expired jobs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-primary-line text-xs sm:text-sm font-semibold text-[#1F2A37] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.adsEnabled}
                      onChange={(e) => updateSettingsField('adsEnabled', e.target.checked)}
                      className="w-4 h-4 accent-primary-dark"
                    />
                    <span>Ads Enabled ({settingsDraft.adsEnabled ? 'ON' : 'OFF'})</span>
                  </label>

                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-primary-line text-xs sm:text-sm font-semibold text-primary-dark cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.adPreviewMode}
                      onChange={(e) => updateSettingsField('adPreviewMode', e.target.checked)}
                      className="w-4 h-4 accent-[var(--color-primary-hover)]"
                    />
                    <span>Ad preview mode ({settingsDraft.adPreviewMode ? 'ON' : 'OFF'})</span>
                  </label>
                </div>
              </div>

              {settingsDraft.adPreviewMode && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  Ad preview mode is ON: while signed in as admin, you will see grey dashed
                  &quot;Ad placement (preview)&quot; boxes across allowed public pages so you can check spacing before AdSense approval. Visitors never see them.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="cms-adsense-pub" className="block text-sm font-medium text-[#1F2A37]">
                    AdSense Publisher ID
                  </label>
                  <input
                    id="cms-adsense-pub"
                    type="text"
                    maxLength={23}
                    placeholder="ca-pub-1234567890123456"
                    value={settingsDraft.adsensePublisherId || ''}
                    onChange={(e) => updateSettingsField('adsensePublisherId', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line font-mono text-sm focus:outline-none focus:border-primary-hover"
                  />
                  <p className="text-xs text-muted">
                    Format: <code className="font-mono">ca-pub-</code> followed by 16 digits.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-primary-line p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-primary-dark">Dynamic /ads.txt preview</p>
                  {pubMatch ? (
                    <code className="block text-xs font-mono text-emerald-800 break-all">
                      google.com, pub-{pubMatch[1]}, DIRECT, f08c47fec0942fa0
                    </code>
                  ) : (
                    <p className="text-xs text-muted">
                      Not published yet (/ads.txt returns 404 until a valid Publisher ID is saved).
                    </p>
                  )}
                </div>
              </div>

              {/* Optional Placement Slot IDs */}
              <div className="space-y-4 pt-2 border-t border-primary-line">
                <div>
                  <h4 className="font-heading text-sm font-bold text-primary-dark">
                    Placement Slot IDs (optional)
                  </h4>
                  <p className="text-xs text-muted">
                    Leave any slot blank to keep that individual placement hidden even when AdSense is ON. Slot IDs are numbers from your AdSense Ad Units screen (6–20 digits).
                  </p>
                </div>

                <div className="space-y-4">
                  {groups.map((grp) => {
                    const items = AD_PLACEMENT_META.filter((m) => m.group === grp.key);
                    return (
                      <div key={grp.key} className="rounded-xl bg-white border border-primary-line p-4 space-y-3">
                        <h5 className="text-xs font-bold uppercase tracking-wider text-primary-dark">
                          {grp.title}
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {items.map((item) => {
                            const fieldId = `cms-slot-${item.key}`;
                            const val = String(settingsDraft[item.settingsField] || '');
                            return (
                              <div key={item.key} className="space-y-1">
                                <label
                                  htmlFor={fieldId}
                                  className="block text-xs font-semibold text-[#1F2A37]"
                                >
                                  {item.label}
                                </label>
                                <input
                                  id={fieldId}
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={20}
                                  placeholder="e.g. 1234567890"
                                  value={val}
                                  onChange={(e) =>
                                    updateSettingsField(
                                      item.settingsField,
                                      e.target.value as SiteSettings[typeof item.settingsField]
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line font-mono text-xs focus:outline-none focus:border-primary-hover focus:bg-white"
                                />
                                <p className="text-xs text-muted">{item.description}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Google Analytics 4 */}
            <div className="rounded-2xl border border-primary-line bg-white p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-primary-dark">
                    Google Analytics 4 (GA4)
                  </h3>
                  <p className="text-xs text-muted">
                    Loads lazily only after a visitor clicks Accept on the cookie notice, with anonymized IP and zero personal data.
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary-soft border border-primary-line text-xs sm:text-sm font-semibold text-[#1F2A37] cursor-pointer self-start sm:self-auto">
                  <input
                    type="checkbox"
                    checked={settingsDraft.analyticsEnabled}
                    onChange={(e) => updateSettingsField('analyticsEnabled', e.target.checked)}
                    className="w-4 h-4 accent-primary-dark"
                  />
                  <span>Analytics Enabled ({settingsDraft.analyticsEnabled ? 'ON' : 'OFF'})</span>
                </label>
              </div>

              <div className="max-w-md space-y-1.5">
                <label htmlFor="cms-ga4-id" className="block text-sm font-medium text-[#1F2A37]">
                  GA4 Measurement ID
                </label>
                <input
                  id="cms-ga4-id"
                  type="text"
                  maxLength={20}
                  placeholder="G-XXXXXXXXXX"
                  value={settingsDraft.gaMeasurementId || ''}
                  onChange={(e) => updateSettingsField('gaMeasurementId', e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line font-mono text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
                />
                <p className="text-xs text-muted">
                  Tracks safe aggregate events only: job Apply clicks, Share clicks, Resume downloads, job submissions, and 75% blog reads.
                </p>
              </div>
            </div>

            {/* Search Console & Bing Webmaster Verification */}
            <div className="rounded-2xl border border-primary-line bg-white p-4 sm:p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-heading text-base font-bold text-primary-dark">
                    Search Console &amp; Bing Webmaster Verification
                  </h3>
                  <p className="text-xs text-muted">
                    Paste only the <code className="font-mono">content</code> token value (not the full &lt;meta&gt; HTML tag). It is added automatically to every page.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="cms-gsc-code" className="block text-sm font-medium text-[#1F2A37]">
                    Google Search Console Verification Code
                  </label>
                  <input
                    id="cms-gsc-code"
                    type="text"
                    maxLength={120}
                    placeholder="e.g. abc123XYZ_verification_token"
                    value={settingsDraft.googleSiteVerification || ''}
                    onChange={(e) => updateSettingsField('googleSiteVerification', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line font-mono text-xs sm:text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
                  />
                  <p className="text-xs text-muted">
                    Renders <code className="font-mono">&lt;meta name=&quot;google-site-verification&quot; ... /&gt;</code>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cms-bing-code" className="block text-sm font-medium text-[#1F2A37]">
                    Bing Webmaster Verification Code (optional)
                  </label>
                  <input
                    id="cms-bing-code"
                    type="text"
                    maxLength={120}
                    placeholder="e.g. 1234567890ABCDEF1234567890ABCDEF"
                    value={settingsDraft.bingSiteVerification || ''}
                    onChange={(e) => updateSettingsField('bingSiteVerification', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line font-mono text-xs sm:text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
                  />
                  <p className="text-xs text-muted">
                    Renders <code className="font-mono">&lt;meta name=&quot;msvalidate.01&quot; ... /&gt;</code>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-primary-line">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Ads & Analytics'}</span>
              </button>
            </div>
          </form>
        );
      })()}

      {/* SUBTABS 3–6: EDITABLE STATIC PAGES (About, Contact, Privacy, Terms) */}
      {activePageSlug && (() => {
        const draft = pageDrafts[activePageSlug];
        const dualUpdated = formatDualDate(draft.updatedAt.slice(0, 10));
        return (
          <form
            onSubmit={(e) => handleSavePageSubmit(e, activePageSlug)}
            className="space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-primary-dark">
                  Edit {SITE_PAGE_LABELS[activePageSlug]}
                </h2>
                <p className="text-xs text-muted tabular-nums">
                  Public URL: /{activePageSlug} · Last updated: {dualUpdated.ad}
                  {dualUpdated.bs ? ` (${dualUpdated.bs})` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <a
                  href={`/${activePageSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] text-xs font-semibold text-primary-dark"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open /{activePageSlug}</span>
                </a>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleResetPageToDefault(activePageSlug)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-[#1F2A37] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to default</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cms-page-title" className="block text-sm font-medium text-[#1F2A37]">
                  Page Title (H1 &amp; SEO Title) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cms-page-title"
                  type="text"
                  maxLength={140}
                  value={draft.title}
                  onChange={(e) => updatePageField(activePageSlug, 'title', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cms-page-subtitle"
                  className="block text-sm font-medium text-[#1F2A37]"
                >
                  Subtitle / Lead Line (optional)
                </label>
                <input
                  id="cms-page-subtitle"
                  type="text"
                  maxLength={300}
                  value={draft.subtitle || ''}
                  onChange={(e) => updatePageField(activePageSlug, 'subtitle', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cms-page-meta" className="block text-sm font-medium text-[#1F2A37]">
                  SEO Meta Description <span className="text-rose-600">*</span>
                </label>
                <span className="text-xs text-muted tabular-nums">
                  {draft.metaDescription.length} / 320
                </span>
              </div>
              <textarea
                id="cms-page-meta"
                rows={2}
                maxLength={320}
                value={draft.metaDescription}
                onChange={(e) =>
                  updatePageField(activePageSlug, 'metaDescription', e.target.value)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
              />
            </div>

            {/* Rich text body editor + Live Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="cms-page-body" className="block text-sm font-medium text-[#1F2A37]">
                  Page Body <span className="text-rose-600">*</span>
                </label>
                <span className="text-xs text-muted tabular-nums">
                  {draft.body.length.toLocaleString()} / 30,000
                </span>
              </div>

              <div className="rounded-2xl border border-primary-line bg-primary-soft overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F2F7FD] border-b border-primary-line">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'h2')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-semibold text-primary-dark cursor-pointer"
                    >
                      H2 ##
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'h3')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-semibold text-primary-dark cursor-pointer"
                    >
                      H3 ###
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'bold')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-bold text-[#1F2A37] cursor-pointer"
                    >
                      Bold
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'bullet')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-[#1F2A37] cursor-pointer"
                    >
                      • Bullet
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'numbered')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-[#1F2A37] cursor-pointer"
                    >
                      1. Numbered
                    </button>
                    <button
                      type="button"
                      onClick={() => insertPageSnippet(activePageSlug, 'link')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-primary-dark cursor-pointer"
                    >
                      Link
                    </button>
                  </div>

                  <div className="inline-flex rounded-xl bg-white border border-primary-line p-0.5">
                    <button
                      type="button"
                      onClick={() => setPageViewMode('edit')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        pageViewMode === 'edit' ? 'bg-primary-dark text-white' : 'text-muted'
                      }`}
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageViewMode('preview')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        pageViewMode === 'preview' ? 'bg-primary-dark text-white' : 'text-muted'
                      }`}
                    >
                      <Eye className="w-3 h-3" /> Preview
                    </button>
                  </div>
                </div>

                {pageViewMode === 'edit' ? (
                  <textarea
                    ref={pageBodyRef}
                    id="cms-page-body"
                    rows={14}
                    maxLength={30000}
                    value={draft.body}
                    onChange={(e) => updatePageField(activePageSlug, 'body', e.target.value)}
                    placeholder="Write page content using ## Headings, ### Subheadings, **bold**, - bullets, 1. numbered lists, and [link text](https://...)..."
                    className="w-full px-4 py-3.5 bg-white text-sm text-[#1F2A37] leading-relaxed focus:outline-none"
                  />
                ) : (
                  <div className="bg-white p-6 sm:p-8 min-h-[280px] max-h-[520px] overflow-y-auto space-y-4">
                    <div className="border-b border-primary-line pb-4 space-y-1.5">
                      <h3 className="font-heading text-2xl font-bold text-primary-dark">
                        {draft.title || DEFAULT_SITE_PAGES[activePageSlug].title}
                      </h3>
                      {draft.subtitle && (
                        <p className="text-sm text-primary">{draft.subtitle}</p>
                      )}
                      <p className="text-xs text-muted tabular-nums">
                        Last updated: {dualUpdated.ad}
                        {dualUpdated.bs ? ` (${dualUpdated.bs})` : ''}
                      </p>
                    </div>
                    <BlogArticleBody body={draft.body} />
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-primary-line">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : `Save ${SITE_PAGE_LABELS[activePageSlug]}`}</span>
              </button>
            </div>
          </form>
        );
      })()}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        busyLabel={confirmState?.busyLabel}
        variant={confirmState?.variant || 'warning'}
        busy={saving}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState) void confirmState.action();
        }}
      />
    </div>
  );
}
