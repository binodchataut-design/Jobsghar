import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { Link } from '../lib/router';

export function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-6">
        <div className="space-y-2">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1E4E8C]">
            About JobsGhar
          </h1>
          <p className="font-nepali text-base text-[#4A90D9]">
            नेपालको सरल र भरपर्दो रोजगारी तथा बोलपत्र पोर्टल
          </p>
        </div>

        <p className="text-base text-[#1F2A37]/90 leading-relaxed">
          JobsGhar (jobsghar.com) is built to make finding jobs and public tenders in Nepal simple,
          fast, and transparent. Many job portals clutter listings with confusing ads, hidden
          deadlines, and broken links. We focus on clear, verified information so candidates and
          organizations across all 77 districts can connect effortlessly.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
          <div className="rounded-2xl bg-[#F8FBFF] border border-[#E2ECF7] p-5 space-y-1.5">
            <h2 className="font-heading text-base font-semibold text-[#1E4E8C]">Nepal-First</h2>
            <p className="text-sm text-[#6B7A8C] leading-relaxed">
              District-level filtering across all 77 districts plus dual AD &amp; Bikram Sambat
              (BS) dates on tender notices.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F8FBFF] border border-[#E2ECF7] p-5 space-y-1.5">
            <h2 className="font-heading text-base font-semibold text-[#1E4E8C]">No Login Needed</h2>
            <p className="text-sm text-[#6B7A8C] leading-relaxed">
              Visitors can browse jobs, read full application steps, and view tender notices without
              creating an account.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F8FBFF] border border-[#E2ECF7] p-5 space-y-1.5">
            <h2 className="font-heading text-base font-semibold text-[#1E4E8C]">Clean &amp; Honest</h2>
            <p className="text-sm text-[#6B7A8C] leading-relaxed">
              Expired jobs are clearly marked so you never waste time applying to closed positions.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <Link
            to="/jobs"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
          >
            Explore Open Jobs
          </Link>
        </div>
      </article>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || message.trim().length < 10) {
      setError('Please enter your name, a valid email address, and a message (at least 10 characters).');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-5">
          <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Contact Us</h1>
          <p className="text-sm sm:text-base text-[#6B7A8C] leading-relaxed">
            Have a question about a job posting, tender notice, or employer listing? Send us a note
            and our Kathmandu team will respond promptly.
          </p>

          <div className="space-y-3 pt-2 text-sm text-[#1F2A37]">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#4A90D9]" />
              <span>hello@jobsghar.com</span>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#4A90D9]" />
              <span>New Baneshwor, Kathmandu, Nepal</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">Message Received</h2>
              <p className="text-sm text-[#6B7A8C]">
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
                <label className="block text-sm font-medium text-[#1F2A37] mb-1.5" htmlFor="contact-name">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sita Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1F2A37] mb-1.5" htmlFor="contact-email">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1F2A37] mb-1.5" htmlFor="contact-msg">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors cursor-pointer"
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

export function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-5">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Privacy Policy</h1>
        <p className="text-xs text-[#6B7A8C]">Effective Date: December 2026 · jobsghar.com</p>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          JobsGhar respects your privacy. Visitors can search and read all published job postings
          and tender notices on JobsGhar without registering, signing in, or providing personal
          information.
        </p>
        <h2 className="font-heading text-lg font-semibold text-[#1F2A37] pt-2">
          1. Information We Collect
        </h2>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          When you voluntarily contact us via the Contact page or email hello@jobsghar.com, we
          collect only your name, email address, and message to reply to your inquiry.
        </p>
        <h2 className="font-heading text-lg font-semibold text-[#1F2A37] pt-2">
          2. Third-Party Applications &amp; Tender Portals
        </h2>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          Job listings and tender notices link to hiring organizations or official procurement portals
          (such as bolpatra.gov.np). When you apply via email or external links, your application is
          governed by the respective organization&apos;s privacy practices.
        </p>
        <h2 className="font-heading text-lg font-semibold text-[#1F2A37] pt-2">3. Contact</h2>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          For privacy questions or data removal requests, email hello@jobsghar.com.
        </p>
      </article>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-8 sm:p-12 space-y-5">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Terms of Use</h1>
        <p className="text-xs text-[#6B7A8C]">Effective Date: December 2026 · jobsghar.com</p>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          By accessing JobsGhar (jobsghar.com), you agree to use this portal strictly for lawful
          career search, recruitment, and procurement notice discovery in Nepal.
        </p>
        <h2 className="font-heading text-lg font-semibold text-[#1F2A37] pt-2">
          1. Accuracy of Listings
        </h2>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          While we review published jobs and tenders carefully, applicants and bidders should always
          verify official deadlines, eligibility, and terms directly with the hiring organization or
          linked official notice before submitting applications or bids.
        </p>
        <h2 className="font-heading text-lg font-semibold text-[#1F2A37] pt-2">
          2. No Recruitment Fees
        </h2>
        <p className="text-sm sm:text-base text-[#1F2A37]/90 leading-relaxed">
          JobsGhar never charges job seekers to browse or apply for vacancies. Please report any
          suspicious listing requesting payment for job interviews to hello@jobsghar.com.
        </p>
      </article>
    </div>
  );
}
