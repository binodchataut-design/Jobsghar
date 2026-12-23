import React, { useEffect, useState } from 'react';
import { Calendar, FileText, Info, Mail, MapPin, Phone, Shield } from 'lucide-react';
import type { SitePageContent, SitePageSlug, SiteSettings } from '../types/portal';
import { DEFAULT_SITE_PAGES, mergeSitePage, mergeSiteSettings } from '../lib/siteDefaults';
import { BlogArticleBody } from '../lib/blogRenderer';
import { Link, useRouter } from '../lib/router';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  useSiteLanguage,
  type SiteLanguage,
} from '../lib/i18n';
import { PageHeader } from '../components/PageHeader';
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';
import { AnimatedCheckBadge, SlideInBlock } from '../components/MotionPrimitives';
import { Button, buttonVariants } from '../components/ui/button';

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
  const copy = SITE_COPY[lang].staticPages;
  const common = SITE_COPY[lang].common;
  const resolved = mergeSitePage('about', page);
  const { title, subtitle } = resolveLocalizedHeader('about', resolved, lang);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt, lang);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <PageHeader
        icon={<Icon icon={Info} size="lg" />}
        iconTone={ICON_TONE_META.guides.tone}
        tagline={copy.missionTaglineCareer}
        title={title}
        subtitle={subtitle || undefined}
      >
        <UpdatedDateBadge label={updatedLabel} prefix={common.lastUpdated} />
      </PageHeader>

      <article className="ui-card p-6 sm:p-10 space-y-6">
        <BlogArticleBody body={resolved.body} />

        <div className="pt-2">
          <Link to="/jobs" className={buttonVariants({ variant: 'primary' })}>
            {copy.exploreOpenJobs}
          </Link>
        </div>
      </article>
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
  const copy = SITE_COPY[lang].staticPages;
  const common = SITE_COPY[lang].common;
  const resolvedPage = mergeSitePage('contact', page);
  const { title, subtitle } = resolveLocalizedHeader('contact', resolvedPage, lang);
  const resolvedSettings = mergeSiteSettings(settings);
  const updatedLabel = formatUpdatedDateLabel(resolvedPage.updatedAt, lang);

  const { search } = useRouter();
  const initialSubject = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get(
    'subject'
  ) || '';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [hasError, setHasError] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const querySubject =
      new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('subject') || '';
    if (querySubject) {
      setSubject(querySubject);
    }
  }, [search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || message.trim().length < 10) {
      setHasError(true);
      return;
    }
    setHasError(false);
    setSubmitted(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <PageHeader
        icon={<Icon icon={Mail} size="lg" />}
        iconTone={ICON_TONE_META.location.tone}
        title={title}
        subtitle={subtitle || undefined}
      >
        <UpdatedDateBadge label={updatedLabel} prefix={common.lastUpdated} />
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 space-y-5">
          <div className="space-y-3 text-sm text-ink bg-primary-soft border border-primary-line rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <Icon icon={Mail} size="sm" tone="blue" />
              <a
                href={`mailto:${resolvedSettings.contactEmail}`}
                className="link-underline hover:text-primary-text break-all"
              >
                {resolvedSettings.contactEmail}
              </a>
            </div>
            {resolvedSettings.contactPhone && (
              <div className="flex items-center gap-2.5">
                <Icon icon={Phone} size="sm" tone="blue" />
                <span>{resolvedSettings.contactPhone}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Icon icon={MapPin} size="sm" tone="cyan" />
              <span>{resolvedSettings.contactAddress}</span>
            </div>
          </div>

          {resolvedPage.body.trim() && (
            <div className="pt-1">
              <BlogArticleBody body={resolvedPage.body} />
            </div>
          )}
        </div>

        <div className="md:col-span-7 ui-card p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <AnimatedCheckBadge />
              <SlideInBlock className="space-y-3">
                <h2 className="font-heading text-xl font-bold text-primary-text">
                  {copy.messageReceivedTitle}
                </h2>
                <p className="text-sm text-muted">
                  {copy.messageReceivedBody(name, email)}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setSubmitted(false);
                    setName('');
                    setEmail('');
                    setSubject('');
                    setMessage('');
                  }}
                  className="mt-2"
                >
                  {copy.sendAnotherMessage}
                </Button>
              </SlideInBlock>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {hasError && (
                <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 rounded-xl p-3">
                  {copy.contactError}
                </p>
              )}
              <div>
                <label
                  className="block text-sm font-medium text-ink mb-1.5"
                  htmlFor="contact-name"
                >
                  {copy.fullNameLabel}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={copy.fullNamePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-surface"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-ink mb-1.5"
                  htmlFor="contact-email"
                >
                  {copy.emailLabel}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={copy.emailPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-surface"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-ink mb-1.5"
                  htmlFor="contact-subject"
                >
                  {copy.subjectLabel} <span className="text-xs text-muted font-normal">{common.optionalTag}</span>
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={copy.subjectPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-surface"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-ink mb-1.5"
                  htmlFor="contact-msg"
                >
                  {copy.messageLabel}
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={copy.messagePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-surface"
                />
              </div>
              <Button type="submit" variant="finish" size="full">
                {copy.sendMessageBtn}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage({ page }: { page?: SitePageContent }) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;
  const resolved = mergeSitePage('privacy', page);
  const { title, subtitle } = resolveLocalizedHeader('privacy', resolved, lang);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt, lang);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      <PageHeader
        icon={<Icon icon={Shield} size="lg" />}
        iconTone={ICON_TONE_META.safety.tone}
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
