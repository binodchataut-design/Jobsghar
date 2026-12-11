export interface ConfiguredAgentSource {
  id: string;
  name: string;
  url: string;
  tier: 1 | 2 | 3;
  kind: 'tender' | 'job' | 'blog-discovery';
  enabled: boolean;
  render?: 'http' | 'js';
  note?: string;
}

/**
 * Synced with agents/sources.yaml (single source of truth for the newsroom pipeline).
 */
export const CONFIGURED_AGENT_SOURCES: ConfiguredAgentSource[] = [
  // Tier 1: Official Tenders & Lok Sewa (Highest Priority)
  {
    id: 'bolpatra-egp',
    name: 'Nepal e-GP / Bolpatra',
    url: 'https://bolpatra.gov.np/egp/',
    tier: 1,
    kind: 'tender',
    enabled: true,
    render: 'js',
    note: 'Official e-GP national bidding portal (Playwright JS render)',
  },
  {
    id: 'ppmo-official',
    name: 'Public Procurement Monitoring Office (PPMO)',
    url: 'https://ppmo.gov.np/',
    tier: 1,
    kind: 'tender',
    enabled: false,
    render: 'http',
    note: 'Disabled: regulator notices only (actual bids live on Bolpatra)',
  },
  {
    id: 'lok-sewa-aayog',
    name: 'Public Service Commission / Lok Sewa Aayog',
    url: 'https://psc.gov.np/',
    tier: 1,
    kind: 'job',
    enabled: true,
    render: 'js',
    note: 'Official civil service vacancy notices (Playwright JS render)',
  },
  {
    id: 'lok-sewa-search',
    name: 'Lok Sewa Aayog (Advanced Notice Search)',
    url: 'https://psc.gov.np/advanced-search',
    tier: 1,
    kind: 'job',
    enabled: true,
    render: 'js',
    note: 'Filtered official PSC advertisements (Playwright JS render)',
  },

  // Tier 2: Top 10 Nepali Job Portals
  { id: 'merojob', name: 'MeroJob', url: 'https://merojob.com/', tier: 2, kind: 'job', enabled: true },
  { id: 'jobsnepal', name: 'JobsNepal', url: 'https://www.jobsnepal.com/', tier: 2, kind: 'job', enabled: true },
  { id: 'kumarijob', name: 'Kumari Job', url: 'https://www.kumarijob.com/search', tier: 2, kind: 'job', enabled: true },
  { id: 'ramrojob', name: 'RamroJob', url: 'https://www.ramrojob.com/', tier: 2, kind: 'job', enabled: true, render: 'js' },
  { id: 'merorojgari', name: 'MeroRojgari', url: 'https://merorojgari.com/', tier: 2, kind: 'job', enabled: true },
  {
    id: 'jobejee',
    name: 'Jobejee',
    url: 'https://jobejee.com/',
    tier: 2,
    kind: 'job',
    enabled: false,
    note: 'Disabled: unreachable from CI runners (connection timeout)',
  },
  { id: 'rollingnexus', name: 'Rolling Nexus', url: 'https://rollingnexus.com/jobs', tier: 2, kind: 'job', enabled: true },
  { id: 'necojobs', name: 'NecoJobs', url: 'https://www.necojobs.com.np/', tier: 2, kind: 'job', enabled: true },
  { id: 'kantipurjob', name: 'Kantipur Job', url: 'https://kantipurjob.com/searchjob', tier: 2, kind: 'job', enabled: true },
  { id: 'rojgarisanjal', name: 'Rojgari Sanjal', url: 'https://rojgarisanjal.com/', tier: 2, kind: 'job', enabled: false },

  // Tier 3: Blog Topic & Trend Discovery (headings only; never copy articles)
  {
    id: 'merojob-blog',
    name: 'MeroJob Blog',
    url: 'https://merojob.com/blog/',
    tier: 3,
    kind: 'blog-discovery',
    enabled: true,
    note: 'Topic-gap discovery only',
  },
  {
    id: 'kumarijob-blog',
    name: 'Kumari Job Blog',
    url: 'https://www.kumarijob.com/blog',
    tier: 3,
    kind: 'blog-discovery',
    enabled: true,
    note: 'Topic-gap discovery only',
  },
  {
    id: 'rollingnexus-blog',
    name: 'Rolling Nexus Careers Blog',
    url: 'https://rollingnexus.com/blogs/menu/Rolling-Careers',
    tier: 3,
    kind: 'blog-discovery',
    enabled: true,
    note: 'Topic-gap discovery only',
  },
  {
    id: 'necojobs-blog',
    name: 'NecoJobs Blog',
    url: 'https://www.necojobs.com.np/blogs',
    tier: 3,
    kind: 'blog-discovery',
    enabled: true,
    note: 'Topic-gap discovery only',
  },
];
