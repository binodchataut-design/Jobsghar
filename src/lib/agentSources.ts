export interface ConfiguredAgentSource {
  id: string;
  name: string;
  url: string;
  tier: 1 | 2 | 3;
  kind: 'tender' | 'job' | 'blog-discovery';
  note?: string;
}

export const CONFIGURED_AGENT_SOURCES: ConfiguredAgentSource[] = [
  // Tier 1: Official Tenders & Lok Sewa (Highest Priority)
  {
    id: 'bolpatra-egp',
    name: 'Nepal e-GP / Bolpatra',
    url: 'https://bolpatra.gov.np/',
    tier: 1,
    kind: 'tender',
    note: 'Official e-GP national bidding portal',
  },
  {
    id: 'ppmo-official',
    name: 'Public Procurement Monitoring Office (PPMO)',
    url: 'https://ppmo.gov.np/',
    tier: 1,
    kind: 'tender',
    note: 'Official procurement notices & directives',
  },
  {
    id: 'lok-sewa-aayog',
    name: 'Public Service Commission / Lok Sewa Aayog',
    url: 'https://psc.gov.np/',
    tier: 1,
    kind: 'job',
    note: 'Official civil service vacancy notices',
  },
  {
    id: 'lok-sewa-search',
    name: 'Lok Sewa Aayog (Advanced Notice Search)',
    url: 'https://psc.gov.np/advanced-search',
    tier: 1,
    kind: 'job',
    note: 'Filtered official PSC advertisements',
  },

  // Tier 2: Top 10 Nepali Job Portals
  { id: 'merojob', name: 'MeroJob', url: 'https://merojob.com/', tier: 2, kind: 'job' },
  { id: 'jobsnepal', name: 'JobsNepal', url: 'https://www.jobsnepal.com/', tier: 2, kind: 'job' },
  { id: 'kumarijob', name: 'Kumari Job', url: 'https://www.kumarijob.com/', tier: 2, kind: 'job' },
  { id: 'ramrojob', name: 'RamroJob', url: 'https://www.ramrojob.com/', tier: 2, kind: 'job' },
  { id: 'merorojgari', name: 'MeroRojgari', url: 'https://merorojgari.com/', tier: 2, kind: 'job' },
  { id: 'jobejee', name: 'Jobejee', url: 'https://jobejee.com/', tier: 2, kind: 'job' },
  { id: 'rollingnexus', name: 'Rolling Nexus', url: 'https://rollingnexus.com/jobs', tier: 2, kind: 'job' },
  { id: 'necojobs', name: 'NecoJobs', url: 'https://www.necojobs.com.np/', tier: 2, kind: 'job' },
  { id: 'kantipurjob', name: 'Kantipur Job', url: 'https://kantipurjob.com/', tier: 2, kind: 'job' },
  { id: 'rojgarisanjal', name: 'Rojgari Sanjal', url: 'https://rojgarisanjal.com/', tier: 2, kind: 'job' },

  // Tier 3: Blog Topic & Trend Discovery (headings only; never copy articles)
  {
    id: 'merojob-blog',
    name: 'MeroJob Blog',
    url: 'https://merojob.com/blog/',
    tier: 3,
    kind: 'blog-discovery',
    note: 'Topic-gap discovery only',
  },
  {
    id: 'kumarijob-blog',
    name: 'Kumari Job Blog',
    url: 'https://www.kumarijob.com/blog',
    tier: 3,
    kind: 'blog-discovery',
    note: 'Topic-gap discovery only',
  },
  {
    id: 'rollingnexus-blog',
    name: 'Rolling Nexus Careers Blog',
    url: 'https://rollingnexus.com/blogs/menu/Rolling-Careers',
    tier: 3,
    kind: 'blog-discovery',
    note: 'Topic-gap discovery only',
  },
  {
    id: 'necojobs-blog',
    name: 'NecoJobs Blog',
    url: 'https://www.necojobs.com.np/blogs',
    tier: 3,
    kind: 'blog-discovery',
    note: 'Topic-gap discovery only',
  },
];
