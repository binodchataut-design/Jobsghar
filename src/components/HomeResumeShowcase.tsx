import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { Link } from '../lib/router';
import { getNepaliLangAttr, SITE_COPY } from '../lib/i18n';
import { buttonVariants } from './ui/button';
import { Icon } from './ui/icon';
import { RevealSection } from './MotionPrimitives';
import { SectionHeading } from './SectionHeading';

type CuratedTemplateId = 'modern-blue' | 'loksewa' | 'executive-serif' | 'fresher-first';
type SiteCopyShape = (typeof SITE_COPY)['en' | 'ne'];

interface ShowcaseTemplateMeta {
  id: CuratedTemplateId;
  accentHex: string;
  supportsPhoto: boolean;
  sectorEn: string;
  sectorNe: string;
  specEn: string;
  specNe: string;
}

const CURATED_TEMPLATES: ShowcaseTemplateMeta[] = [
  {
    id: 'modern-blue',
    accentHex: '#1E4E8C',
    supportsPhoto: true,
    sectorEn: 'Banking · NGOs · Corporate',
    sectorNe: 'बैंकिङ · एनजीओ · कर्पोरेट',
    specEn: 'A4 · Sidebar Layout · PDF & Word',
    specNe: 'A4 · साइडबार ढाँचा · PDF र Word',
  },
  {
    id: 'loksewa',
    accentHex: '#111827',
    supportsPhoto: true,
    sectorEn: 'Nepal Government · Loksewa',
    sectorNe: 'नेपाल सरकार · लोकसेवा',
    specEn: 'A4 · Official Biodata Table · ATS',
    specNe: 'A4 · सरकारी तालिका · ATS उपयुक्त',
  },
  {
    id: 'executive-serif',
    accentHex: '#1E3A8A',
    supportsPhoto: true,
    sectorEn: 'Management · Accounting · ATS',
    sectorNe: 'व्यवस्थापन · लेखा · वरिष्ठ पद',
    specEn: 'A4 · Editorial Serif · ATS-Ready',
    specNe: 'A4 · सेरिफ ढाँचा · ATS-मैत्री',
  },
  {
    id: 'fresher-first',
    accentHex: '#0284C7',
    supportsPhoto: true,
    sectorEn: 'Graduates · Internships · Tech',
    sectorNe: 'स्नातक · इन्टर्नसिप · आईटी',
    specEn: 'A4 · Skills-First · PDF & Word',
    specNe: 'A4 · सीप प्राथमिकता · PDF र Word',
  },
];

function MiniLayoutThumbnail({
  id,
  active,
}: {
  id: CuratedTemplateId;
  active: boolean;
}) {
  const frameBorder = active ? 'border-primary shadow-sm' : 'border-primary-line';

  if (id === 'modern-blue') {
    return (
      <div
        aria-hidden="true"
        className={`w-11 h-14 shrink-0 rounded-md border bg-white overflow-hidden grid grid-cols-12 transition-colors ${frameBorder}`}
      >
        <div className="col-span-4 bg-[#1E4E8C] p-1 flex flex-col gap-1">
          <span className="block w-3.5 h-3.5 rounded-sm bg-white/85 mx-auto" />
          <span className="block h-0.5 w-full bg-[#F5A623]" />
          <span className="block h-0.5 w-3/4 bg-white/55" />
          <span className="block h-0.5 w-4/5 bg-white/55" />
        </div>
        <div className="col-span-8 p-1.5 flex flex-col gap-1">
          <span className="block h-1 w-4/5 bg-[#00015E]" />
          <span className="block h-0.5 w-3/5 bg-[#5B6B7E]/50" />
          <span className="mt-0.5 block h-0.5 w-1/2 bg-[#1E4E8C]" />
          <span className="block h-0.5 w-full bg-[#CBD5E1]" />
          <span className="block h-0.5 w-5/6 bg-[#CBD5E1]" />
        </div>
      </div>
    );
  }

  if (id === 'loksewa') {
    return (
      <div
        aria-hidden="true"
        className={`w-11 h-14 shrink-0 rounded-md border bg-white p-1.5 flex flex-col gap-1 transition-colors ${frameBorder}`}
      >
        <div className="flex items-start justify-between gap-1">
          <div className="flex-1 space-y-0.5 pt-0.5">
            <span className="block h-1 w-4/5 bg-[#111827]" />
            <span className="block h-0.5 w-3/5 bg-[#64748B]" />
          </div>
          <span className="w-3 h-3.5 border border-[#111827] bg-[#F1F5F9] shrink-0" />
        </div>
        <div className="border border-[#111827]/80 flex-1 grid grid-rows-3 divide-y divide-[#111827]/60">
          <div className="grid grid-cols-2 divide-x divide-[#111827]/60" />
          <div className="grid grid-cols-2 divide-x divide-[#111827]/60" />
          <div />
        </div>
      </div>
    );
  }

  if (id === 'executive-serif') {
    return (
      <div
        aria-hidden="true"
        className={`w-11 h-14 shrink-0 rounded-md border bg-white p-1.5 flex flex-col gap-1 transition-colors ${frameBorder}`}
      >
        <div className="border-t-2 border-[#1E3A8A] pt-1 text-center space-y-0.5">
          <span className="block h-1 w-3/4 mx-auto bg-[#00015E]" />
          <span className="block h-0.5 w-1/2 mx-auto bg-[#64748B]/70" />
        </div>
        <span className="block h-px w-full bg-[#CBD5E1]" />
        <span className="block h-0.5 w-2/5 bg-[#1E3A8A]" />
        <span className="block h-0.5 w-full bg-[#CBD5E1]" />
        <span className="block h-0.5 w-5/6 bg-[#CBD5E1]" />
        <span className="mt-0.5 block h-0.5 w-2/5 bg-[#1E3A8A]" />
        <span className="block h-0.5 w-4/5 bg-[#CBD5E1]" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`w-11 h-14 shrink-0 rounded-md border bg-white overflow-hidden flex flex-col transition-colors ${frameBorder}`}
    >
      <div className="bg-[#E0F2FE] border-b border-[#0284C7]/40 px-1.5 py-1 flex items-center gap-1">
        <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] shrink-0" />
        <div className="flex-1 space-y-0.5">
          <span className="block h-0.5 w-4/5 bg-[#00015E]" />
          <span className="block h-0.5 w-1/2 bg-[#0284C7]" />
        </div>
      </div>
      <div className="p-1.5 space-y-1">
        <div className="flex gap-0.5">
          <span className="h-1.5 w-3 rounded-sm bg-[#E0F2FE]" />
          <span className="h-1.5 w-3 rounded-sm bg-[#E0F2FE]" />
        </div>
        <span className="block h-0.5 w-3/4 bg-[#CBD5E1]" />
        <span className="block h-0.5 w-full bg-[#CBD5E1]" />
        <span className="block h-0.5 w-4/5 bg-[#CBD5E1]" />
      </div>
    </div>
  );
}

function LiveA4PreviewSheet({
  templateId,
  lang,
}: {
  templateId: CuratedTemplateId;
  lang: 'en' | 'ne';
}) {
  const sample = SITE_COPY[lang].home.resumeSample;
  const initials = lang === 'ne' ? 'सीश' : 'SS';

  if (templateId === 'modern-blue') {
    return (
      <div className="min-h-[388px] sm:min-h-[404px] grid grid-cols-12 bg-white text-[#1F2A37]">
        {/* Deep Royal Blue Left Sidebar */}
        <div className="col-span-5 bg-[#1E4E8C] text-white p-3.5 sm:p-4 flex flex-col justify-between border-r border-[#D3E4F6]">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/30 flex items-center justify-center font-heading font-bold text-xs tracking-wide shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p
                  lang={getNepaliLangAttr(sample.name, lang)}
                  className="font-heading text-[13px] font-bold leading-snug text-white"
                >
                  {sample.name}
                </p>
                <p
                  lang={getNepaliLangAttr(sample.role, lang)}
                  className="text-[10px] text-[#DCEBFA] leading-snug mt-0.5"
                >
                  {sample.role}
                </p>
              </div>
            </div>

            <div className="h-[2px] w-10 bg-[#F5A623] rounded-full" />

            <div className="space-y-1.5 text-[10px] text-[#EAF3FC]">
              <div className="flex items-center gap-1.5">
                <Icon icon={MapPin} size="xs" className="text-[#F5A623] shrink-0" />
                <span lang={getNepaliLangAttr(sample.city, lang)} className="truncate">
                  {sample.city}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Icon icon={Phone} size="xs" className="text-[#F5A623] shrink-0" />
                <span className="truncate tabular-nums">{sample.phone}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Icon icon={Mail} size="xs" className="text-[#F5A623] shrink-0" />
                <span className="truncate">{sample.email}</span>
              </div>
            </div>

            <div className="pt-1">
              <p
                lang={getNepaliLangAttr(sample.skillsHeading, lang)}
                className="text-[9.5px] font-bold uppercase tracking-wider text-[#DCEBFA] border-b border-white/20 pb-1"
              >
                {sample.skillsHeading}
              </p>
              <ul className="mt-2 space-y-1.5">
                {sample.skills.map((skill) => (
                  <li
                    key={skill}
                    lang={getNepaliLangAttr(skill, lang)}
                    className="text-[10px] text-white/95 flex items-center gap-1.5"
                  >
                    <span className="w-1 h-1 rounded-full bg-[#F5A623] shrink-0" />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="pt-3 text-[9.5px] text-[#DCEBFA]/85 border-t border-white/15">
            {lang === 'ne' ? 'भाषा: नेपाली, अंग्रेजी' : 'Languages: Nepali, English'}
          </p>
        </div>

        {/* Clean White Right Main Column */}
        <div className="col-span-7 p-3.5 sm:p-4 space-y-3">
          <div>
            <p
              lang={getNepaliLangAttr(sample.summaryHeading, lang)}
              className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1"
            >
              {sample.summaryHeading}
            </p>
            <p
              lang={getNepaliLangAttr(sample.summaryText, lang)}
              className="mt-1.5 text-[10.5px] leading-[1.5] text-[#475569]"
            >
              {sample.summaryText}
            </p>
          </div>

          <div>
            <p
              lang={getNepaliLangAttr(sample.experienceHeading, lang)}
              className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1"
            >
              {sample.experienceHeading}
            </p>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-baseline justify-between gap-1.5">
                <p
                  lang={getNepaliLangAttr(sample.expRole, lang)}
                  className="text-[11px] font-semibold text-[#0F172A]"
                >
                  {sample.expRole}
                </p>
                <span className="text-[9.5px] text-[#5B6B7E] tabular-nums shrink-0">
                  {sample.expYears}
                </span>
              </div>
              <p
                lang={getNepaliLangAttr(sample.expCompany, lang)}
                className="text-[10px] font-medium text-[#2F73BF]"
              >
                {sample.expCompany}
              </p>
              <p
                lang={getNepaliLangAttr(sample.expBullet, lang)}
                className="text-[10.5px] leading-[1.48] text-[#475569]"
              >
                {sample.expBullet}
              </p>
            </div>
          </div>

          <div>
            <p
              lang={getNepaliLangAttr(sample.educationHeading, lang)}
              className="text-[10px] font-bold uppercase tracking-wider text-[#1E4E8C] border-b border-[#E2ECF7] pb-1"
            >
              {sample.educationHeading}
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-1.5">
              <p
                lang={getNepaliLangAttr(sample.eduDegree, lang)}
                className="text-[10.5px] font-semibold text-[#0F172A]"
              >
                {sample.eduDegree}
              </p>
              <span className="text-[9.5px] text-[#5B6B7E] tabular-nums shrink-0">
                {sample.eduYear}
              </span>
            </div>
            <p
              lang={getNepaliLangAttr(sample.eduSchool, lang)}
              className="text-[10px] text-[#5B6B7E]"
            >
              {sample.eduSchool}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'loksewa') {
    return (
      <div className="min-h-[388px] sm:min-h-[404px] bg-white text-[#111827] p-4 sm:p-5 space-y-3">
        {/* Formal Government Masthead + Passport Photo Frame */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#111827] pb-2.5">
          <div className="space-y-0.5 pt-0.5">
            <p className="text-[9.5px] font-bold uppercase tracking-widest text-[#475569]">
              {lang === 'ne' ? 'व्यक्तिगत विवरण (बायोडाटा)' : 'CURRICULUM VITAE · BIO-DATA'}
            </p>
            <p
              lang={getNepaliLangAttr(sample.name, lang)}
              className="font-heading text-[16px] font-bold text-[#111827]"
            >
              {sample.name}
            </p>
            <p
              lang={getNepaliLangAttr(sample.role, lang)}
              className="text-[11px] font-medium text-[#334155]"
            >
              {sample.role}
            </p>
            <p className="text-[9.5px] text-[#475569] tabular-nums">
              {sample.city} · {sample.phone}
            </p>
          </div>

          <div className="w-14 h-[66px] border border-[#111827] bg-[#F8FAFC] flex flex-col items-center justify-center text-center shrink-0">
            <span className="text-[8.5px] font-semibold uppercase tracking-wide text-[#475569]">
              {lang === 'ne' ? 'फोटो' : 'Passport'}
            </span>
            <span className="text-[8px] text-[#64748B]">
              {lang === 'ne' ? 'PP साइज' : 'Photo'}
            </span>
          </div>
        </div>

        {/* Boxed Personal Particulars Table */}
        <div>
          <p className="bg-[#F1F5F9] border border-[#111827] border-b-0 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#111827]">
            {lang === 'ne' ? '१. व्यक्तिगत विवरण' : '1. Personal Particulars'}
          </p>
          <div className="border border-[#111827] divide-y divide-[#CBD5E1] text-[10px]">
            <div className="grid grid-cols-12">
              <span className="col-span-5 px-2 py-1 font-semibold bg-[#F8FAFC] border-r border-[#CBD5E1]">
                {lang === 'ne' ? 'ठेगाना' : 'Permanent Address'}
              </span>
              <span className="col-span-7 px-2 py-1 text-[#334155]">{sample.city}</span>
            </div>
            <div className="grid grid-cols-12">
              <span className="col-span-5 px-2 py-1 font-semibold bg-[#F8FAFC] border-r border-[#CBD5E1]">
                {lang === 'ne' ? 'सम्पर्क / इमेल' : 'Contact & Email'}
              </span>
              <span className="col-span-7 px-2 py-1 text-[#334155] truncate">{sample.email}</span>
            </div>
          </div>
        </div>

        {/* Academic Qualification Table */}
        <div>
          <p className="bg-[#F1F5F9] border border-[#111827] border-b-0 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#111827]">
            {lang === 'ne' ? '२. शैक्षिक योग्यता' : '2. Academic Qualification'}
          </p>
          <div className="border border-[#111827] text-[10px]">
            <div className="grid grid-cols-12 bg-[#F8FAFC] border-b border-[#CBD5E1] font-semibold">
              <span className="col-span-5 px-2 py-1 border-r border-[#CBD5E1]">
                {lang === 'ne' ? 'तह / उपाधि' : 'Degree'}
              </span>
              <span className="col-span-5 px-2 py-1 border-r border-[#CBD5E1]">
                {lang === 'ne' ? 'विश्वविद्यालय' : 'Board / University'}
              </span>
              <span className="col-span-2 px-1.5 py-1 text-right">
                {lang === 'ne' ? 'साल' : 'Year'}
              </span>
            </div>
            <div className="grid grid-cols-12 text-[#334155]">
              <span className="col-span-5 px-2 py-1.5 border-r border-[#CBD5E1] font-medium">
                {sample.eduDegree}
              </span>
              <span className="col-span-5 px-2 py-1.5 border-r border-[#CBD5E1]">
                {sample.eduSchool}
              </span>
              <span className="col-span-2 px-1.5 py-1.5 text-right tabular-nums">
                {sample.eduYear}
              </span>
            </div>
          </div>
        </div>

        {/* Experience & Declaration Footer */}
        <div>
          <p className="bg-[#F1F5F9] border border-[#111827] border-b-0 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#111827]">
            {lang === 'ne' ? '३. सेवा अनुभव' : '3. Service & Work Experience'}
          </p>
          <div className="border border-[#111827] px-2 py-1.5 text-[10px] space-y-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-[#111827]">
                {sample.expRole} — {sample.expCompany}
              </span>
              <span className="text-[9.5px] tabular-nums text-[#475569] shrink-0">
                {sample.expYears}
              </span>
            </div>
            <p className="text-[#334155] leading-[1.45]">{sample.expBullet}</p>
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'executive-serif') {
    return (
      <div className="min-h-[388px] sm:min-h-[404px] bg-white text-[#1F2A37] p-4 sm:p-5 border-t-4 border-[#1E3A8A] space-y-3">
        {/* Centered Editorial Serif Masthead */}
        <div className="text-center border-b border-[#CBD5E1] pb-2.5">
          <p
            lang={getNepaliLangAttr(sample.name, lang)}
            className="font-serif text-[18px] font-bold text-[#0F172A] tracking-normal"
          >
            {sample.name}
          </p>
          <p
            lang={getNepaliLangAttr(sample.role, lang)}
            className="text-[11px] font-semibold text-[#1E3A8A] mt-0.5"
          >
            {sample.role}
          </p>
          <p className="text-[9.5px] text-[#5B6B7E] mt-1 tabular-nums">
            {sample.city} · {sample.phone} · {sample.email}
          </p>
        </div>

        {/* Profile Summary */}
        <div>
          <p className="font-serif text-[10.5px] font-bold uppercase tracking-wider text-[#1E3A8A] border-b border-[#E2E8F0] pb-0.5">
            {sample.summaryHeading}
          </p>
          <p
            lang={getNepaliLangAttr(sample.summaryText, lang)}
            className="mt-1.5 text-[10.5px] leading-[1.52] text-[#475569]"
          >
            {sample.summaryText}
          </p>
        </div>

        {/* Experience */}
        <div>
          <p className="font-serif text-[10.5px] font-bold uppercase tracking-wider text-[#1E3A8A] border-b border-[#E2E8F0] pb-0.5">
            {sample.experienceHeading}
          </p>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-bold text-[#0F172A]">{sample.expRole}</p>
              <span className="text-[9.5px] text-[#5B6B7E] tabular-nums shrink-0">
                {sample.expYears}
              </span>
            </div>
            <p className="text-[10px] italic text-[#1E3A8A]">{sample.expCompany}</p>
            <p className="text-[10.5px] leading-[1.48] text-[#475569]">• {sample.expBullet}</p>
          </div>
        </div>

        {/* Education & Core Skills */}
        <div className="grid grid-cols-12 gap-3 pt-0.5">
          <div className="col-span-7">
            <p className="font-serif text-[10.5px] font-bold uppercase tracking-wider text-[#1E3A8A] border-b border-[#E2E8F0] pb-0.5">
              {sample.educationHeading}
            </p>
            <p className="mt-1.5 text-[10.5px] font-semibold text-[#0F172A]">{sample.eduDegree}</p>
            <p className="text-[9.5px] text-[#5B6B7E]">
              {sample.eduSchool} ({sample.eduYear})
            </p>
          </div>
          <div className="col-span-5">
            <p className="font-serif text-[10.5px] font-bold uppercase tracking-wider text-[#1E3A8A] border-b border-[#E2E8F0] pb-0.5">
              {sample.skillsHeading}
            </p>
            <p className="mt-1.5 text-[10px] leading-[1.5] text-[#475569]">
              {sample.skills.join(' · ')}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // fresher-first
  return (
    <div className="min-h-[388px] sm:min-h-[404px] bg-white text-[#1F2A37]">
      {/* Sky Blue Fresher Header Band */}
      <div className="bg-[#F0F9FF] border-b-2 border-[#0284C7] px-4 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[#0284C7] text-white font-heading font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p
              lang={getNepaliLangAttr(sample.name, lang)}
              className="font-heading text-[15px] font-bold text-[#0F172A]"
            >
              {sample.name}
            </p>
            <p
              lang={getNepaliLangAttr(sample.role, lang)}
              className="text-[11px] font-semibold text-[#0369A1]"
            >
              {sample.role}
            </p>
            <p className="text-[9.5px] text-[#475569] mt-0.5 truncate">
              {sample.city} · {sample.email}
            </p>
          </div>
        </div>
      </div>

      {/* Skills-First Body */}
      <div className="p-4 space-y-3">
        {/* Skills highlighted FIRST */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1] border-l-[3px] border-[#0284C7] pl-2">
            {sample.skillsHeading}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {sample.skills.map((skill) => (
              <div
                key={skill}
                className="flex items-center gap-1.5 rounded-md bg-[#F0F9FF] border border-[#BAE6FD] px-2 py-1 text-[10px] font-medium text-[#0C4A6E]"
              >
                <Icon icon={Check} size="xs" className="text-[#0284C7] shrink-0" />
                <span className="truncate">{skill}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Education highlighted SECOND */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1] border-l-[3px] border-[#0284C7] pl-2">
            {sample.educationHeading}
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#0F172A]">{sample.eduDegree}</p>
            <span className="text-[9.5px] text-[#5B6B7E] tabular-nums shrink-0">
              {sample.eduYear}
            </span>
          </div>
          <p className="text-[10px] text-[#5B6B7E]">{sample.eduSchool}</p>
        </div>

        {/* Practical Experience / Internship THIRD */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1] border-l-[3px] border-[#0284C7] pl-2">
            {sample.experienceHeading}
          </p>
          <div className="mt-1.5 space-y-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-semibold text-[#0F172A]">{sample.expRole}</p>
              <span className="text-[9.5px] text-[#5B6B7E] tabular-nums shrink-0">
                {sample.expYears}
              </span>
            </div>
            <p className="text-[10px] font-medium text-[#0369A1]">{sample.expCompany}</p>
            <p className="text-[10.5px] leading-[1.48] text-[#475569]">{sample.expBullet}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface HomeResumeShowcaseProps {
  lang: 'en' | 'ne';
  copy: SiteCopyShape['home'];
  eyebrow: string;
  headline: string;
  body: string;
  ctaText: string;
}

export function HomeResumeShowcase({
  lang,
  copy,
  eyebrow,
  headline,
  body,
  ctaText,
}: HomeResumeShowcaseProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = CURATED_TEMPLATES[selectedIndex] ?? CURATED_TEMPLATES[0];
  const cvTemplatesCopy = SITE_COPY[lang].resumeBuilder.templates;

  const getTemplateLabel = (id: CuratedTemplateId) => {
    const entry = cvTemplatesCopy[id] as { label: string; shortLabel?: string; desc: string };
    return {
      shortName: entry.shortLabel || entry.label,
      fullName: entry.label,
      desc: entry.desc,
    };
  };

  const activeLabels = getTemplateLabel(selected.id);
  const editorHref = `/resume-builder/editor?template=${encodeURIComponent(selected.id)}&photo=${
    selected.supportsPhoto ? '1' : '0'
  }`;
  const browseAllLabel =
    ctaText && ctaText !== copy.resumeCtaDefault
      ? ctaText
      : lang === 'ne'
        ? 'सबै १८ ढाँचा हेर्नुहोस्'
        : 'Browse all 18 templates';

  const handleCycle = (delta: number) => {
    setSelectedIndex((prev) => (prev + delta + CURATED_TEMPLATES.length) % CURATED_TEMPLATES.length);
  };

  return (
    <section key="resumeBanner" className="page-container py-9 sm:py-14">
      <RevealSection>
        <div className="glass-card rounded-2xl p-5 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Brand Pitch + Interactive Template Picker + Actions */}
            <div className="lg:col-span-6 space-y-5 min-w-0">
              <div className="space-y-3">
                {eyebrow && (
                  <p
                    lang={getNepaliLangAttr(eyebrow, lang)}
                    className={`text-[13px] font-semibold text-navy dark:text-[#CFE1FF] uppercase ${
                      lang === 'ne' ? 'leading-[1.45]' : 'tracking-wide'
                    }`}
                  >
                    {eyebrow}
                  </p>
                )}
                <SectionHeading title={headline} className="mb-0" />
                {body && (
                  <p
                    lang={getNepaliLangAttr(body, lang)}
                    className={`body-text max-w-xl ${lang === 'ne' ? 'leading-[1.55]' : ''}`}
                  >
                    {body}
                  </p>
                )}
              </div>

              {/* Interactive Curated Template Selector (4 Pickable Templates) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p
                    lang={getNepaliLangAttr(
                      lang === 'ne' ? 'ढाँचा छान्नुहोस् र तुरुन्त हेर्नुहोस्' : 'Pick a template to preview',
                      lang
                    )}
                    className="text-[13px] font-semibold text-navy dark:text-[#E2ECFF]"
                  >
                    {lang === 'ne'
                      ? 'ढाँचा छान्नुहोस् र तुरुन्त हेर्नुहोस्'
                      : 'Pick a template to preview'}
                  </p>
                  <span className="text-[12px] font-medium text-muted tabular-nums">
                    {lang === 'ne' ? '४ लोकप्रिय · जम्मा १८' : '4 featured · 18 total'}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label={lang === 'ne' ? 'सिभी ढाँचा सूची' : 'Featured CV templates'}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  {CURATED_TEMPLATES.map((tpl, idx) => {
                    const isSelected = idx === selectedIndex;
                    const labels = getTemplateLabel(tpl.id);
                    const sectorText = lang === 'ne' ? tpl.sectorNe : tpl.sectorEn;

                    return (
                      <button
                        key={tpl.id}
                        id={`home-cv-tab-${tpl.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-controls="home-cv-preview-panel"
                        onClick={() => setSelectedIndex(idx)}
                        className={`group relative flex items-center gap-3 rounded-xl border p-2.5 text-left min-h-[72px] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          isSelected
                            ? 'border-primary bg-primary-soft/65 dark:bg-primary/15 shadow-[0_6px_18px_rgba(0,56,168,0.10)]'
                            : 'border-primary-line bg-surface hover:border-primary/50 hover:bg-primary-soft/25 dark:hover:bg-primary/10'
                        }`}
                      >
                        <MiniLayoutThumbnail id={tpl.id} active={isSelected} />

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              lang={getNepaliLangAttr(labels.shortName, lang)}
                              className={`text-[13.5px] font-bold truncate ${
                                isSelected
                                  ? 'text-primary dark:text-[#93C5FD]'
                                  : 'text-navy dark:text-[#F1F5FF]'
                              }`}
                            >
                              {labels.shortName}
                            </span>
                            {isSelected && (
                              <Icon
                                icon={Check}
                                size="xs"
                                tone="blue"
                                className="shrink-0"
                              />
                            )}
                          </div>
                          <p
                            lang={getNepaliLangAttr(sectorText, lang)}
                            className={`text-[11.5px] text-muted truncate ${
                              lang === 'ne' ? 'leading-[1.4]' : ''
                            }`}
                          >
                            {sectorText}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Core Benefits */}
              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 pt-0.5">
                {copy.resumeBenefits.map((benefit) => (
                  <li
                    key={benefit}
                    lang={getNepaliLangAttr(benefit, lang)}
                    className={`flex items-start gap-2 text-[13px] font-medium text-ink ${
                      lang === 'ne' ? 'leading-[1.45]' : ''
                    }`}
                  >
                    <Icon icon={CheckCircle2} size="sm" tone="green" className="mt-0.5 shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>

              {/* Dual Action Row: Direct Selected Template Launch + Full Gallery Link */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link
                  to={editorHref}
                  className={buttonVariants({
                    variant: 'primary',
                    className: 'group w-full sm:w-auto',
                  })}
                >
                  <Icon icon={FileText} size="md" />
                  <span lang={getNepaliLangAttr(activeLabels.shortName, lang)}>
                    {lang === 'ne'
                      ? `"${activeLabels.shortName}" बाट बनाउनुहोस्`
                      : `Use ${activeLabels.shortName}`}
                  </span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  to="/resume-builder"
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'w-full sm:w-auto',
                  })}
                >
                  <span lang={getNepaliLangAttr(browseAllLabel, lang)}>{browseAllLabel}</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Interactive Live A4 Preview Desk */}
            <div
              id="home-cv-preview-panel"
              role="tabpanel"
              aria-labelledby={`home-cv-tab-${selected.id}`}
              className="lg:col-span-6 min-w-0"
            >
              <div className="rounded-2xl bg-[#EEF4FC] dark:bg-[#101A31] border border-primary-line p-3.5 sm:p-5">
                {/* Desk Top Header Strip */}
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-primary-line">
                  <div className="min-w-0">
                    <p
                      lang={getNepaliLangAttr(activeLabels.fullName, lang)}
                      className="text-[13.5px] font-bold text-navy dark:text-[#F1F5FF] truncate"
                    >
                      {activeLabels.fullName}
                    </p>
                    <p
                      lang={getNepaliLangAttr(selected.specNe, lang)}
                      className="text-[11.5px] text-muted truncate"
                    >
                      {lang === 'ne' ? selected.specNe : selected.specEn}
                    </p>
                  </div>

                  {/* Quick Desk Page Switcher */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCycle(-1)}
                      aria-label={lang === 'ne' ? 'अघिल्लो ढाँचा' : 'Previous template'}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-primary-line bg-surface text-navy dark:text-[#E2ECFF] hover:border-primary hover:text-primary transition-colors"
                    >
                      <Icon icon={ChevronLeft} size="sm" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycle(1)}
                      aria-label={lang === 'ne' ? 'अर्को ढाँचा' : 'Next template'}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-primary-line bg-surface text-navy dark:text-[#E2ECFF] hover:border-primary hover:text-primary transition-colors"
                    >
                      <Icon icon={ChevronRight} size="sm" />
                    </button>
                  </div>
                </div>

                {/* Stacked A4 Paper Stage */}
                <div className="relative max-w-[390px] mx-auto pt-1 pb-2">
                  {/* Subtle back sheet for tactile desk depth */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-x-2 top-2 bottom-1 rounded-xl bg-white/80 border border-[#D3E4F6] rotate-[1.75deg] pointer-events-none"
                  />

                  {/* Active Crisp A4 Document Surface */}
                  <div
                    key={selected.id}
                    className="relative rounded-xl border border-[#CBDDF3] bg-white shadow-[0_14px_34px_rgba(0,22,89,0.12)] overflow-hidden transition-opacity duration-200"
                  >
                    <LiveA4PreviewSheet templateId={selected.id} lang={lang} />

                    {/* Clean Document Action Footer Bar */}
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F8FBFF] border-t border-[#E2ECF7] text-[12px]">
                      <span
                        lang={getNepaliLangAttr(activeLabels.desc, lang)}
                        className="text-[#5B6B7E] truncate"
                      >
                        {activeLabels.desc}
                      </span>
                      <Link
                        to={editorHref}
                        className="inline-flex items-center gap-1 font-semibold text-primary hover:underline shrink-0 whitespace-nowrap py-1"
                      >
                        <span lang={getNepaliLangAttr('सम्पादन गर्नुहोस्', lang)}>
                          {lang === 'ne' ? 'यो छान्नुहोस्' : 'Customize'}
                        </span>
                        <Icon icon={ArrowRight} size="xs" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>
    </section>
  );
}
