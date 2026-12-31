import { Calendar, FileText, Info, Mail, Shield } from 'lucide-react';
import type { SitePageContent, SitePageSlug, SiteSettings } from '../types/portal';
import { DEFAULT_SITE_PAGES, mergeSitePage, mergeSiteSettings } from '../lib/siteDefaults';
import { BlogArticleBody } from '../lib/blogRenderer';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  useSiteLanguage,
  type SiteLanguage,
} from '../lib/i18n';
import { PageHeader } from '../components/PageHeader';
import { AboutSections } from '../components/AboutSections';
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';
import { ContactContent } from '../components/ContactContent';
import { PrivacySections } from '../components/PrivacySections';

/** Start of the earlier default About text, which may be saved in the database. */
const OLD_ABOUT_OPENING =
  'JobsGhar (jobsghar.com) is built to make finding jobs and public tenders';

const OLD_CONTACT_OPENING = 'Whether you are an employer verifying a free job submission';

const OLD_PRIVACY_OPENING = 'JobsGhar respects your privacy. Visitors can search';

function formatUpdatedDateLabel(raw: string | undefined, lang: SiteLanguage): string {
  const ymd = (raw || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    return raw || '';
  }
  return formatLocalizedDualDate(ymd, lang).combined;
}

function resolveLocalizedHeader(
  slug: SitePageSlug,
  resolved: SitePageContent,
  lang: SiteLanguage
): { title: string; subtitle: string } {
  const copy = SITE_COPY[lang].staticPages;
  const def = DEFAULT_SITE_PAGES[slug];
  const defaultTitles: Record<SitePageSlug, string> = {
    about: copy.aboutTitleDefault,
    contact: copy.contactTitleDefault,
    privacy: copy.privacyTitleDefault,
    terms: copy.termsTitleDefault,
  };
  const defaultSubtitles: Record<SitePageSlug, string> = {
    about: copy.aboutSubtitleDefault,
    contact: copy.contactSubtitleDefault,
    privacy: copy.privacySubtitleDefault,
    terms: copy.termsSubtitleDefault,
  };
  const title =
    resolved.title.trim() === def.title.trim() ? defaultTitles[slug] : resolved.title;
  const resolvedSub = (resolved.subtitle || '').trim();
  const defSub = (def.subtitle || '').trim();
  const isLegacyAboutNepaliDefault =
    slug === 'about' && resolvedSub === 'नेपालको सरल र भरपर्दो रोजगारी तथा बोलपत्र पोर्टल';
  const subtitle =
    resolvedSub === defSub || isLegacyAboutNepaliDefault ? defaultSubtitles[slug] : resolvedSub;
  return { title, subtitle };
}

function UpdatedDateBadge({ label, prefix }: { label: string; prefix: string }) {
  if (!label) return null;
  return (
    <p className="inline-flex items-center gap-1.5 text-xs text-muted bg-surface border border-primary-line rounded-xl px-3 py-1.5">
      <Icon icon={Calendar} size="sm" tone="amber" />
      <span>
        {prefix}: {label}
      </span>
    </p>
  );
}

export function AboutPage({ page }: { page?: SitePageContent }) {
  const { lang } = useSiteLanguage();
  const resolved = mergeSitePage('about', page);
  const { title } = resolveLocalizedHeader('about', resolved, lang);
  // Text the admin wrote replaces the designed sections; untouched default text does not
  const body = resolved.body.trim();
  const hasOwnText =
    body !== DEFAULT_SITE_PAGES.about.body.trim() && !body.startsWith(OLD_ABOUT_OPENING);

  return (
    <div className="page-container py-8 sm:py-10 max-w-3xl space-y-8">
      <PageHeader icon={<Icon icon={Info} size="lg" />} title={title} />

      {hasOwnText ? (
        <article className="ui-card p-6 sm:p-10 space-y-6">
          <BlogArticleBody body={resolved.body} />
        </article>
      ) : (
        <AboutSections />
      )}
    </div>
  );
}

export function ContactPage({
  page,
  settings,
}: {
  page?: SitePageContent;
  settings?: SiteSettings;
}) {
  const { lang } = useSiteLanguage();
  const resolvedPage = mergeSitePage('contact', page);
  const { title } = resolveLocalizedHeader('contact', resolvedPage, lang);
  const body = resolvedPage.body.trim();
  const hasOwnText =
    body !== DEFAULT_SITE_PAGES.contact.body.trim() && !body.startsWith(OLD_CONTACT_OPENING);

  return (
    <div className="page-container py-8 sm:py-10 max-w-3xl space-y-8">
      <PageHeader icon={<Icon icon={Mail} size="lg" />} title={title} />
      <ContactContent settings={mergeSiteSettings(settings)} />
      {hasOwnText && (
        <article className="ui-card p-6 sm:p-10">
          <BlogArticleBody body={resolvedPage.body} />
        </article>
      )}
    </div>
  );
}

export function PrivacyPage({ page }: { page?: SitePageContent }) {
  const { lang } = useSiteLanguage();
  const resolved = mergeSitePage('privacy', page);
  const { title } = resolveLocalizedHeader('privacy', resolved, lang);
  const body = resolved.body.trim();
  const hasOwnText =
    body !== DEFAULT_SITE_PAGES.privacy.body.trim() && !body.startsWith(OLD_PRIVACY_OPENING);

  return (
    <div className="page-container py-8 sm:py-10 max-w-3xl space-y-8">
      <PageHeader icon={<Icon icon={Shield} size="lg" />} title={title} />

      {hasOwnText ? (
        <article className="ui-card p-6 sm:p-10 space-y-6">
          <BlogArticleBody body={resolved.body} />
        </article>
      ) : (
        <PrivacySections />
      )}
    </div>
  );
}

export function TermsPage({ page }: { page?: SitePageContent }) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;
  const resolved = mergeSitePage('terms', page);
  const { title, subtitle } = resolveLocalizedHeader('terms', resolved, lang);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt, lang);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <PageHeader
        icon={<Icon icon={FileText} size="lg" />}
        iconTone={ICON_TONE_META.description.tone}
        title={title}
        subtitle={subtitle || undefined}
      >
        <UpdatedDateBadge label={updatedLabel} prefix={common.lastUpdated} />
      </PageHeader>

      <article className="ui-card p-6 sm:p-10 space-y-6">
        <BlogArticleBody body={resolved.body} />
      </article>
    </div>
  );
}
