import React, { useState } from 'react';
import { Calendar, CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import type { SitePageContent, SiteSettings } from '../types/portal';
import { mergeSitePage, mergeSiteSettings } from '../lib/siteDefaults';
import { BlogArticleBody } from '../lib/blogRenderer';
import { formatDualDate } from '../lib/bsDate';
import { Link } from '../lib/router';

function formatUpdatedDateLabel(raw?: string): string {
  const ymd = (raw || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    return raw || '';
  }
  const dual = formatDualDate(ymd);
  return dual.bs ? `${dual.ad} (${dual.bs})` : dual.ad;
}

export function AboutPage({ page }: { page?: SitePageContent }) {
  const resolved = mergeSitePage('about', page);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-6">
        <div className="space-y-2 border-b border-[#E2ECF7] pb-5">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1E4E8C]">
            {resolved.title}
          </h1>
          {resolved.subtitle && (
            <p className="font-nepali text-base text-[#2F73BF] leading-relaxed">
              {resolved.subtitle}
            </p>
          )}
          {updatedLabel && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#5B6B7E] pt-1">
              <Calendar className="w-3.5 h-3.5 text-[#2F73BF]" />
              <span>Last updated: {updatedLabel}</span>
            </p>
          )}
        </div>

        <BlogArticleBody body={resolved.body} />

        <div className="pt-2">
          <Link
            to="/jobs"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
          >
            Explore Open Jobs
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
  const resolvedPage = mergeSitePage('contact', page);
  const resolvedSettings = mergeSiteSettings(settings);
  const updatedLabel = formatUpdatedDateLabel(resolvedPage.updatedAt);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || message.trim().length < 10) {
      setError(
        'Please enter your name, a valid email address, and a message (at least 10 characters).'
      );
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 space-y-5">
          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">
              {resolvedPage.title}
            </h1>
            {resolvedPage.subtitle && (
              <p className="text-sm sm:text-base text-[#5B6B7E] leading-relaxed">
                {resolvedPage.subtitle}
              </p>
            )}
            {updatedLabel && (
              <p className="inline-flex items-center gap-1.5 text-xs text-[#5B6B7E]">
                <Calendar className="w-3.5 h-3.5 text-[#2F73BF]" />
                <span>Last updated: {updatedLabel}</span>
              </p>
            )}
          </div>

          <div className="space-y-3 pt-1 text-sm text-[#1F2A37] bg-[#F8FBFF] border border-[#E2ECF7] rounded-2xl p-4">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#2F73BF] shrink-0" />
              <a
                href={`mailto:${resolvedSettings.contactEmail}`}
                className="hover:text-[#1E4E8C] hover:underline break-all"
              >
                {resolvedSettings.contactEmail}
              </a>
            </div>
            {resolvedSettings.contactPhone && (
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#2F73BF] shrink-0" />
                <span>{resolvedSettings.contactPhone}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
              <span>{resolvedSettings.contactAddress}</span>
            </div>
          </div>

          {resolvedPage.body.trim() && (
            <div className="pt-1">
              <BlogArticleBody body={resolvedPage.body} />
            </div>
          )}
        </div>

        <div className="md:col-span-7 bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">Message Received</h2>
              <p className="text-sm text-[#5B6B7E]">
                Thank you, {name}. We have received your inquiry and will reply to {email} soon.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="mt-2 px-5 py-2 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-sm font-semibold cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  {error}
                </p>
              )}
              <div>
                <label
                  className="block text-sm font-medium text-[#1F2A37] mb-1.5"
                  htmlFor="contact-name"
                >
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sita Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-[#1F2A37] mb-1.5"
                  htmlFor="contact-email"
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-[#1F2A37] mb-1.5"
                  htmlFor="contact-msg"
                >
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage({ page }: { page?: SitePageContent }) {
  const resolved = mergeSitePage('privacy', page);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-6">
        <div className="space-y-2 border-b border-[#E2ECF7] pb-5">
          <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">{resolved.title}</h1>
          {resolved.subtitle && <p className="text-xs sm:text-sm text-[#5B6B7E]">{resolved.subtitle}</p>}
          {updatedLabel && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#5B6B7E]">
              <Calendar className="w-3.5 h-3.5 text-[#2F73BF]" />
              <span>Last updated: {updatedLabel}</span>
            </p>
          )}
        </div>

        <BlogArticleBody body={resolved.body} />
      </article>
    </div>
  );
}

export function TermsPage({ page }: { page?: SitePageContent }) {
  const resolved = mergeSitePage('terms', page);
  const updatedLabel = formatUpdatedDateLabel(resolved.updatedAt);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-6">
        <div className="space-y-2 border-b border-[#E2ECF7] pb-5">
          <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">{resolved.title}</h1>
          {resolved.subtitle && <p className="text-xs sm:text-sm text-[#5B6B7E]">{resolved.subtitle}</p>}
          {updatedLabel && (
            <p className="inline-flex items-center gap-1.5 text-xs text-[#5B6B7E]">
              <Calendar className="w-3.5 h-3.5 text-[#2F73BF]" />
              <span>Last updated: {updatedLabel}</span>
            </p>
          )}
        </div>

        <BlogArticleBody body={resolved.body} />
      </article>
    </div>
  );
}
