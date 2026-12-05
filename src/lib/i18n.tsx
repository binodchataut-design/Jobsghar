import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { toNepaliDigits } from './bsDate';

export type SiteLanguage = 'en' | 'ne';

const LANG_STORAGE_KEY = 'jobsghar_lang';

interface LanguageContextValue {
  lang: SiteLanguage;
  setLang: (next: SiteLanguage) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Always start with 'en' so SSR HTML and initial client hydration match cleanly.
  const [lang, setLangState] = useState<SiteLanguage>('en');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'ne' || saved === 'en') {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setLang = (next: SiteLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleLang = () => {
    setLang(lang === 'en' ? 'ne' : 'en');
  };

  const value = useMemo(
    () => ({
      lang,
      setLang,
      toggleLang,
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useSiteLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function formatStatNumber(n: number, lang: SiteLanguage): string {
  return lang === 'ne' ? toNepaliDigits(n) : String(n);
}

export const SITE_COPY = {
  en: {
    nav: {
      home: 'Home',
      jobs: 'Jobs',
      tenders: 'Tenders',
      blog: 'Blog',
      resumeBuilder: 'Resume Builder',
      postJob: 'Post a Job',
    },
    home: {
      heroBadge: 'Free for everyone',
      heroHeadlineDefault: "Nepal's job portal",
      searchPlaceholder: 'Job title, skill or company',
      allNepal: 'All Nepal',
      searchButton: 'Search',
      popularLabel: 'Popular:',
      quickNgoIngo: 'NGO/INGO',
      quickBanking: 'Banking',
      quickIt: 'IT',
      quickGovernment: 'Government',
      quickFullTime: 'Full-time',
      statJobsLabel: 'Open jobs',
      statTendersLabel: 'Open tenders',
      statDistrictsLabel: 'Districts covered',
      whyTitle: 'Why choose JobsGhar for jobs in Nepal?',
      whyIntro:
        'JobsGhar is a free job and tender portal built for Nepal. Search vacancies, build your CV and post jobs without creating an account, and without paying anything.',
      whyCards: [
        {
          id: 'free-everyone',
          title: '100% free for everyone',
          description:
            'Job seekers, employers and tender readers never pay. No hidden fees, no premium plans.',
        },
        {
          id: 'no-login',
          title: 'No login to search jobs',
          description:
            'Browse jobs and tenders from any device without signing up. Open a vacancy and apply straight away.',
        },
        {
          id: 'free-cv',
          title: 'Free CV builder, no account',
          description:
            'Create a clean CV in minutes, including the Nepal government (Lok Sewa) format, and download it as PDF or Word. Your data stays in your browser.',
        },
        {
          id: 'employers-free',
          title: 'Employers post jobs free',
          description:
            'Post a vacancy without creating an account. Every job is reviewed before it goes live, usually within 24 hours.',
        },
      ],
      whyBrowseJobsCta: 'Browse jobs',
      whyBuildCvCta: 'Build my CV free',
      whyPostJobCta: 'Post a job free',
      categoriesTitle: 'Browse by category',
      allJobsLink: 'All jobs',
      openJobSingular: 'open job',
      openJobsPlural: 'open jobs',
      latestJobsTitle: 'Latest Jobs',
      latestJobsSubtitle: 'Verified opportunities from organizations across Nepal',
      viewAllJobs: 'View all jobs',
      noOpenJobsTitle: 'No open jobs right now.',
      noOpenJobsBody: 'Check back soon or post a job for free to reach candidates across Nepal.',
      latestTendersTitle: 'Latest Tenders',
      latestTendersSubtitle:
        'Public & institutional procurement notices with AD and Bikram Sambat (BS) dates',
      viewAllTenders: 'View all tenders',
      noOpenTendersTitle: 'No open tenders right now',
      noOpenTendersBody: 'New procurement notices are added regularly.',
      browseAllJobsBtn: 'Browse all jobs',
      tenderSectorsTitle: 'Browse tenders by sector',
      allSectorsLink: 'All sectors',
      resumeHeadlineDefault: 'Build a clean CV with our free Resume Builder',
      resumeCtaDefault: 'Build my CV free',
      resumeBenefits: [
        '100% free, no login required',
        'Download crisp A4 PDF or editable Word (.docx)',
        'Includes Nepal Government (Loksewa style) format',
      ],
      postJobHeadlineDefault: 'Post a job for free',
      postJobCtaDefault: 'Post a Job for Free',
      postJobBenefits: [
        'Free to post',
        'Reviewed within 24 hours',
        'Reach job seekers across Nepal',
      ],
      guidesTitle: 'Career & Tender Guides',
      guidesSubtitle: 'Practical tips for job seekers and tender bidders across Nepal',
      readAllGuides: 'Read all guides',
    },
  },
  ne: {
    nav: {
      home: 'गृहपृष्ठ',
      jobs: 'रोजगारी',
      tenders: 'टेन्डर',
      blog: 'ब्लग',
      resumeBuilder: 'बायोडाटा',
      postJob: 'विज्ञापन राख्नुहोस्',
    },
    home: {
      heroBadge: 'सबैका लागि निःशुल्क',
      heroHeadlineDefault: 'नेपालको जागिर पोर्टल',
      searchPlaceholder: 'पद, सीप वा संस्थाको नाम',
      allNepal: 'सम्पूर्ण नेपाल',
      searchButton: 'खोज्नुहोस्',
      popularLabel: 'लोकप्रिय:',
      quickNgoIngo: 'एनजीओ/आईएनजीओ',
      quickBanking: 'बैंकिङ',
      quickIt: 'आईटी',
      quickGovernment: 'सरकारी',
      quickFullTime: 'पूर्णकालीन',
      statJobsLabel: 'खुला रोजगारी',
      statTendersLabel: 'खुला टेन्डर',
      statDistrictsLabel: 'जिल्ला समेटिएको',
      whyTitle: 'नेपालमा रोजगारीका लागि JobsGhar किन रोज्ने?',
      whyIntro:
        'JobsGhar नेपालका लागि बनाइएको निःशुल्क रोजगारी र टेन्डर पोर्टल हो। खाता नखोली र कुनै शुल्क नतिरी रोजगारी खोज्नुहोस्, बायोडाटा बनाउनुहोस् र विज्ञापन प्रकाशन गर्नुहोस्।',
      whyCards: [
        {
          id: 'free-everyone',
          title: 'सबैका लागि १००% निःशुल्क',
          description:
            'रोजगारी खोज्ने, रोजगारदाता र टेन्डर हेर्ने कसैले पनि शुल्क तिर्नुपर्दैन। न कुनै लुकेको शुल्क छ, न प्रिमियम योजना।',
        },
        {
          id: 'no-login',
          title: 'रोजगारी खोज्न लगइन नचाहिने',
          description:
            'खाता नखोली जुनसुकै डिभाइसबाट रोजगारी र टेन्डर हेर्नुहोस्। विज्ञापन खोलेर सीधै आवेदन दिनुहोस्।',
        },
        {
          id: 'free-cv',
          title: 'निःशुल्क बायोडाटा, खाता बिना',
          description:
            'नेपाल सरकार (लोक सेवा) ढाँचा सहित केही मिनेटमै सफा बायोडाटा बनाएर PDF वा Word मा डाउनलोड गर्नुहोस्। तपाईंको विवरण ब्राउजरमै सुरक्षित रहन्छ।',
        },
        {
          id: 'employers-free',
          title: 'रोजगारदाताले निःशुल्क विज्ञापन राख्न सक्ने',
          description:
            'खाता नबनाई रोजगारी विज्ञापन पठाउनुहोस्। प्रत्येक विज्ञापन सामान्यतया २४ घण्टाभित्र समीक्षा गरेर प्रकाशन गरिन्छ।',
        },
      ],
      whyBrowseJobsCta: 'रोजगारी हेर्नुहोस्',
      whyBuildCvCta: 'निःशुल्क बायोडाटा बनाउनुहोस्',
      whyPostJobCta: 'निःशुल्क विज्ञापन राख्नुहोस्',
      categoriesTitle: 'क्षेत्रअनुसार रोजगारी',
      allJobsLink: 'सबै रोजगारी',
      openJobSingular: 'खुला रोजगारी',
      openJobsPlural: 'खुला रोजगारी',
      latestJobsTitle: 'नयाँ रोजगारीहरू',
      latestJobsSubtitle: 'नेपालभरिका विभिन्न संस्थाहरूबाट प्रमाणित अवसरहरू',
      viewAllJobs: 'सबै रोजगारी हेर्नुहोस्',
      noOpenJobsTitle: 'अहिले कुनै खुला रोजगारी छैन।',
      noOpenJobsBody:
        'चाँडै फेरि जाँच गर्नुहोस् वा नेपालभरका उम्मेदवारसम्म पुग्न निःशुल्क विज्ञापन राख्नुहोस्।',
      latestTendersTitle: 'नयाँ टेन्डर सूचनाहरू',
      latestTendersSubtitle: 'इस्वी संवत् (AD) र विक्रम संवत् (BS) मिति सहितका बोलपत्र सूचनाहरू',
      viewAllTenders: 'सबै टेन्डर हेर्नुहोस्',
      noOpenTendersTitle: 'अहिले कुनै खुला टेन्डर छैन',
      noOpenTendersBody: 'नयाँ खरिद तथा बोलपत्र सूचनाहरू नियमित रूपमा थपिन्छन्।',
      browseAllJobsBtn: 'सबै रोजगारी हेर्नुहोस्',
      tenderSectorsTitle: 'क्षेत्रअनुसार टेन्डर',
      allSectorsLink: 'सबै क्षेत्र',
      resumeHeadlineDefault: 'निःशुल्क रेजुमे बिल्डरबाट आकर्षक बायोडाटा बनाउनुहोस्',
      resumeCtaDefault: 'निःशुल्क बायोडाटा बनाउनुहोस्',
      resumeBenefits: [
        '१००% निःशुल्क, लगइन नचाहिने',
        'A4 PDF र सम्पादन गर्न मिल्ने Word (.docx) डाउनलोड',
        'नेपाल सरकार (लोकसेवा शैली) ढाँचा पनि उपलब्ध',
      ],
      postJobHeadlineDefault: 'निःशुल्क रोजगारी विज्ञापन राख्नुहोस्',
      postJobCtaDefault: 'निःशुल्क विज्ञापन राख्नुहोस्',
      postJobBenefits: [
        'विज्ञापन राख्न निःशुल्क',
        '२४ घण्टाभित्र समीक्षा हुने',
        'नेपालभरिका उम्मेदवारसम्म पुग्ने',
      ],
      guidesTitle: 'करियर र टेन्डर गाइडहरू',
      guidesSubtitle: 'नेपालका रोजगारी खोज्ने र बोलपत्रदाताहरूका लागि उपयोगी टिप्स',
      readAllGuides: 'सबै गाइड पढ्नुहोस्',
    },
  },
} as const;
