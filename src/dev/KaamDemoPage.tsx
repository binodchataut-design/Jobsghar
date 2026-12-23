import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CirclePlus,
  Clock,
  Edit3,
  ExternalLink,
  HandHeart,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Users,
} from 'lucide-react';
import { IconPod } from '../components/ui/icon-pod';
import { Icon, ICON_SIZE_PX } from '../components/ui/icon';
import {
  ALL_ICON_LOOKS,
  ALL_ICON_TONES,
  ICON_REGISTRY,
  ICON_REGISTRY_KEYS,
} from '../lib/iconTones';
import { Button } from '../components/ui/button';
import { Chip } from '../components/ui/chip';
import { Input } from '../components/ui/input';
import { StatusChip } from '../components/kaam/StatusChip';
import { EmployerInterestsSection } from '../components/kaam/EmployerInterestsSection';
import { ContactModePicker } from '../components/kaam/ContactModePicker';
import { CallHoursPicker } from '../components/kaam/CallHoursPicker';
import { KaamHero } from '../components/kaam/KaamHero';
import {
  TONE_AVATAR_CYCLE,
  TONE_CARD_CLASS,
  TONE_TILE_CLASS,
  ToneAvatar,
  ToneIcon,
  getWorkTypeTone,
  type KaamTone,
} from '../components/kaam/ToneIcon';
import {
  KaamAccountStrip,
  type KaamAccountStripState,
} from '../components/kaam/KaamAccountStrip';
import {
  KaamWorkerAuthSheet,
  type WorkerAuthMode,
} from '../components/kaam/KaamWorkerAuthSheet';
import { KaamPhotoCategoryRow } from '../components/kaam/KaamPhotoCategoryRow';
import { KaamJobsListSection } from '../components/kaam/KaamJobsListSection';
import { addDaysAd, getTodayNepalAd } from '../lib/bsDate';
import { getCategoryStats } from '../lib/kaamBrowse';
import { maskWorkerPhone } from '../lib/workerAccount';
import type { Job, JobInterest, JobInterestStatus } from '../types/portal';

const MOCK_INTERESTS: JobInterest[] = [
  {
    id: 'w1_demo-open-1',
    jobId: 'demo-open-1',
    employerUid: 'emp-demo',
    workerUid: 'w1',
    name: 'रमेश तामाङ',
    phone: '+9779841001122',
    district: 'Kathmandu',
    bestTime: 'morning',
    consent: true,
    status: 'new',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    id: 'w2_demo-open-1',
    jobId: 'demo-open-1',
    employerUid: 'emp-demo',
    workerUid: 'w2',
    name: 'सीता गुरुङ',
    phone: '+9779803334455',
    district: 'Lalitpur',
    bestTime: 'day',
    consent: true,
    status: 'called',
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'w3_demo-open-1',
    jobId: 'demo-open-1',
    employerUid: 'emp-demo',
    workerUid: 'w3',
    name: 'कमल मगर',
    phone: '+9779812223344',
    district: 'Bhaktapur',
    bestTime: 'evening',
    consent: true,
    status: 'called',
    createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
  },
];

const DEMO_TODAY_AD = getTodayNepalAd();

const MOCK_KAAM_JOBS: Job[] = [
  {
    id: 'demo-k-1',
    slug: 'demo-cook-kathmandu',
    title: 'कुक चाहिएको छ — थकाली भान्सा घर',
    company: 'हिमालयन मःम र भान्सा घर',
    category: 'Skilled & Field',
    location: 'Kathmandu',
    jobType: 'Full-time',
    experienceLevel: 'Mid Level',
    salary: 'NPR 25,000 / Monthly',
    description: '- Work location: Thamel, Kathmandu\n- Workers needed: 2\n- Joining: Urgent',
    deadline: addDaysAd(DEMO_TODAY_AD, 2),
    publishedAt: DEMO_TODAY_AD,
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    status: 'published',
    featured: false,
    panVerified: true,
    contactCall: true,
    contactWhatsapp: true,
    acceptInterest: true,
  },
  {
    id: 'demo-k-2',
    slug: 'demo-waiter-pokhara',
    title: 'वेटर / वेट्रेस — लेकसाइड क्याफे',
    company: 'फेवा भ्यू रेस्टुरेन्ट',
    category: 'Skilled & Field',
    location: 'Kaski',
    jobType: 'Full-time',
    experienceLevel: 'Not specified',
    salary: 'NPR 18,000 / Monthly',
    description: '- Work location: Lakeside, Kaski\n- Workers needed: 3',
    deadline: addDaysAd(DEMO_TODAY_AD, 1),
    publishedAt: DEMO_TODAY_AD,
    createdAt: new Date(Date.now() - 16 * 60 * 60 * 1000).toISOString(),
    status: 'published',
    featured: false,
    panVerified: true,
    contactCall: true,
    contactWhatsapp: false,
    acceptInterest: true,
  },
  {
    id: 'demo-k-3',
    slug: 'demo-barista-lalitpur',
    title: 'बरिस्ता / चिया कफी बनाउने',
    company: 'पाटन कफी हाउस',
    category: 'Skilled & Field',
    location: 'Lalitpur',
    jobType: 'Full-time',
    experienceLevel: 'Mid Level',
    salary: 'NPR 22,000 / Monthly',
    description: '- Work location: Jhamsikhel, Lalitpur',
    deadline: addDaysAd(DEMO_TODAY_AD, 10),
    publishedAt: DEMO_TODAY_AD,
    createdAt: new Date(Date.now() - 28 * 60 * 60 * 1000).toISOString(),
    status: 'published',
    featured: false,
    panVerified: true,
    contactCall: false,
    contactWhatsapp: true,
    acceptInterest: true,
  },
  ...Array.from({ length: 12 }, (_, idx): Job => {
    const roles = [
      { title: 'भान्सा सहयोगी', loc: 'Kathmandu', pay: 'NPR 16,500 / Monthly' },
      { title: 'पसल सहयोगी', loc: 'Morang', pay: 'NPR 17,000 / Monthly' },
      { title: 'क्यासियर (बिलिङ)', loc: 'Chitwan', pay: 'NPR 19,500 / Monthly' },
      { title: 'हाउसकिपिङ स्टाफ', loc: 'Rupandehi', pay: 'NPR 18,000 / Monthly' },
      { title: 'मार्ट सहयोगी', loc: 'Bhaktapur', pay: 'NPR 17,500 / Monthly' },
      { title: 'भाँडा माझ्ने सहयोगी', loc: 'Sunsari', pay: 'NPR 15,000 / Monthly' },
    ];
    const r = roles[idx % roles.length];
    return {
      id: `demo-k-extra-${idx + 4}`,
      slug: `demo-kaam-${idx + 4}`,
      title: `${r.title} (#${idx + 4})`,
      company: `नेपाल हस्पिटालिटी प्रा.लि. ${idx + 4}`,
      category: 'Skilled & Field',
      location: r.loc,
      jobType: 'Full-time',
      experienceLevel: 'Not specified',
      salary: r.pay,
      description: `- Work location: ${r.loc}`,
      deadline: addDaysAd(DEMO_TODAY_AD, idx === 0 ? 3 : 12 + idx),
      publishedAt: addDaysAd(DEMO_TODAY_AD, -(idx + 3)),
      status: 'published',
      featured: false,
      panVerified: idx % 2 === 0,
      contactCall: true,
      contactWhatsapp: idx % 2 === 0,
      acceptInterest: true,
    };
  }),
];

export function KaamDemoPage() {
  const [interests, setInterests] = useState<JobInterest[]>(MOCK_INTERESTS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [contactCall, setContactCall] = useState(true);
  const [contactWhatsapp, setContactWhatsapp] = useState(true);
  const [acceptInterest, setAcceptInterest] = useState(true);
  const [callFromMin, setCallFromMin] = useState(480);
  const [callToMin, setCallToMin] = useState(1200);
  const [selectedWorkTypes, setSelectedWorkTypes] = useState<string[]>(['cook', 'kitchen_helper']);
  const [selectedExp, setSelectedExp] = useState('1_3y');
  const [payType, setPayType] = useState<'daily' | 'monthly'>('monthly');

  const [hubState, setHubState] = useState<'signedOut' | 'unverified' | 'verified'>('signedOut');
  const [manageVerified, setManageVerified] = useState(true);
  const [postDemoStep, setPostDemoStep] = useState<1 | 2 | 3>(1);
  const [seekerAuthState, setSeekerAuthState] = useState<KaamAccountStripState>('anonEmpty');
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);
  const [demoSheetMode, setDemoSheetMode] = useState<WorkerAuthMode>('register');
  const [demoPhone, setDemoPhone] = useState('9841000023');
  const [seekerJobsState, setSeekerJobsState] = useState<'twelvePlus' | 'empty'>('twelvePlus');

  const demoJobs = seekerJobsState === 'twelvePlus' ? MOCK_KAAM_JOBS : [];
  const demoCategoryStats = getCategoryStats(demoJobs, DEMO_TODAY_AD);

  const newCount = interests.filter((i) => i.status === 'new').length;

  return (
    <div className="page-container py-7 sm:py-10 space-y-10 max-w-4xl mx-auto">
      <div className="rounded-xl border border-primary-line bg-primary-soft px-4 py-3 text-sm text-primary-dark font-semibold">
        DEV PREVIEW: Unified Icon System &amp; Kaam UI Presentation Demo (Mock Data · Tree-Shaken in Production)
      </div>

      {/* 00. Unified Icon System Showcase (20 Registry Keys x 3 Looks, Light + Dark) */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            ००. Unified Icon System (20 Registry Keys × 3 Looks · Light &amp; Dark)
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Looks: <code>soft</code>, <code>glass</code> (duotone fill + SVG drop-shadow), <code>gem</code> (gradient pill, max 6/screen). Tones: 7 semantic hues.
          </p>
        </div>

        {(['light', 'dark'] as const).map((surfaceMode) => (
          <div
            key={surfaceMode}
            className={
              surfaceMode === 'dark'
                ? 'dark rounded-2xl border border-white/15 bg-[#0B0F1A] text-[#F1F5FF] p-4 sm:p-5 space-y-5'
                : 'rounded-2xl border border-primary-line bg-surface text-ink p-4 sm:p-5 space-y-5'
            }
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading text-sm font-bold uppercase tracking-wide">
                {surfaceMode === 'dark' ? 'Dark Surface (#0B0F1A)' : 'Light Surface (#FFFFFF)'}
              </span>
              <span className="text-xs text-muted">7 Tones × 3 Looks + 20 Registry Keys</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {ALL_ICON_TONES.map((tone) => (
                <div
                  key={tone}
                  className="rounded-xl border border-primary-line/70 p-2.5 flex flex-col items-center gap-2 text-center"
                >
                  <div className="flex items-center gap-1.5">
                    {ALL_ICON_LOOKS.map((look) => (
                      <IconPod
                        key={look}
                        tone={tone}
                        look={look}
                        size="sm"
                        icon={ICON_REGISTRY.jobs.icon}
                        title={`${tone} · ${look}`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold capitalize">{tone}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ICON_REGISTRY_KEYS.map((key) => {
                const entry = ICON_REGISTRY[key];
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-primary-line/70 px-3 py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        <code>{key}</code> · <span className="text-muted font-medium">{entry.tone}</span>
                      </p>
                      <p className="text-[11px] text-muted truncate">{entry.label}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ALL_ICON_LOOKS.map((look) => (
                        <IconPod
                          key={look}
                          registryKey={key}
                          tone={entry.tone}
                          look={look}
                          size="sm"
                          duotone={entry.duotone}
                          icon={entry.icon}
                          title={`${key} (${look})`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* 0A. Dhaka Heroes & 5 Tone Cards */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          ०क. Dhaka Heroes &amp; Semantic Tone Cards
        </h2>

        <KaamHero
          variant="seeker"
          eyebrow="सीप र क्षेत्रीय काम · नेपालभर"
          titleNe="सीप र क्षेत्रीय काम"
          titleEn="Skilled & Field Work"
          subtitle="निःशुल्क · कामदारले कहिल्यै पैसा तिर्दैन · सिधा फोन वा WhatsApp"
          action={
            <button type="button" className="btn-accent min-h-[48px] px-6 font-nepali">
              <span>खुला काम हेर्नुहोस्</span>
            </button>
          }
          switchLink={{
            to: '/kaam/employer',
            label: 'कामदार चाहिएको छ? →',
          }}
        />

        <KaamHero
          variant="employer"
          eyebrow="व्यवसाय र कामदार भर्ती"
          titleNe="कामदार चाहिएको छ?"
          titleEn="Hiring workers?"
          switchLink={{
            to: '/kaam',
            label: 'म काम खोज्दैछु →',
          }}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <KaamHero
            compact
            variant="seeker"
            eyebrow="कामदार प्रोफाइल · निःशुल्क"
            titleNe="तपाईंको कामदार प्रोफाइल"
          />
          <KaamHero
            compact
            variant="employer"
            eyebrow="कामदार भर्ती · निःशुल्क"
            titleNe="कामदार खोज्नुहोस्"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(
            [
              {
                tone: 'blue' as KaamTone,
                label: 'Blue · Post / Call',
                title: 'जागिर पोस्ट',
                icon: CirclePlus,
              },
              {
                tone: 'cyan' as KaamTone,
                label: 'Cyan · Account / Dash',
                title: 'ड्यासबोर्ड / खाता',
                icon: LayoutDashboard,
              },
              {
                tone: 'amber' as KaamTone,
                label: 'Amber · Register / Users',
                title: 'व्यवसाय / कामदार',
                icon: Store,
              },
              {
                tone: 'rose' as KaamTone,
                label: 'Rose · Safety / Interest',
                title: 'सुरक्षा / इच्छुक',
                icon: HandHeart,
              },
              {
                tone: 'green' as KaamTone,
                label: 'Green · WhatsApp',
                title: 'WhatsApp सम्पर्क',
                icon: MessageCircle,
              },
            ] as const
          ).map((card) => (
            <div
              key={card.tone}
              className={`rounded-2xl border border-primary-line bg-surface ${TONE_CARD_CLASS[card.tone]} p-4 space-y-2.5`}
            >
              <ToneIcon tone={card.tone} icon={card.icon} />
              <div className="space-y-0.5">
                <p className="font-nepali text-sm font-bold text-navy leading-[1.4]">
                  {card.title}
                </p>
                <p className="text-xs text-muted">{card.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 0. Employer Hub (/kaam/employer) States */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            ०. Employer Hub (/kaam/employer) States
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'signedOut', label: 'Signed out' },
                { key: 'unverified', label: 'Signed in · Unverified' },
                { key: 'verified', label: 'Signed in · Verified' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setHubState(opt.key)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  hubState === opt.key
                    ? 'bg-primary border-primary text-white'
                    : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <KaamHero
          variant="employer"
          eyebrow="व्यवसाय र कामदार भर्ती"
          titleNe="कामदार चाहिएको छ?"
          titleEn="Hiring workers?"
          switchLink={{
            to: '/kaam',
            label: 'म काम खोज्दैछु →',
          }}
        />

        {hubState !== 'signedOut' && (
          <div className="rounded-2xl border border-primary-line bg-surface p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-lg font-bold text-navy">
                    {hubState === 'verified'
                      ? 'हिमालयन मःम र भान्सा घर'
                      : 'नयाँ काठमाडौँ किराना पसल'}
                  </h3>
                  <StatusChip
                    tone={hubState === 'verified' ? 'verified' : 'pending'}
                    label={hubState === 'verified' ? 'PAN प्रमाणित' : 'PAN जाँचमा'}
                  />
                </div>
                <p className="text-xs sm:text-sm text-muted tabular-nums">
                  {hubState === 'verified'
                    ? '98••••••22 · राम बहादुर · काठमाडौँ'
                    : '98••••••11 · सुनिता श्रेष्ठ · ललितपुर'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-2 rounded-xl border border-primary-line text-xs font-semibold text-primary-text">
                <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>लगआउट</span>
              </span>
            </div>
            {hubState === 'unverified' && (
              <p className="text-xs text-[#9A5B00] bg-[#FEF7E8] border border-[#F5A623]/40 rounded-xl px-3.5 py-2 leading-[1.5]">
                तपाईंको PAN जाँच हुँदैछ। प्रमाणित भएपछि तपाईंको जागिर तुरुन्तै प्रकाशित हुनेछ।
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
          <div className="md:col-span-2 rounded-2xl border border-primary-line bg-surface tone-card-blue px-4 py-4 sm:px-5 sm:py-5 min-h-[82px] flex flex-row items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-row items-center gap-3.5 min-w-0 flex-1">
              <ToneIcon look="gem" tone="blue" icon={CirclePlus} />
              <div className="min-w-0 space-y-0.5">
                <h3 className="font-nepali text-base sm:text-lg font-bold text-navy leading-[1.35] truncate sm:whitespace-normal">
                  जागिर पोस्ट गर्नुहोस्
                </h3>
                <p className="font-nepali text-xs sm:text-sm text-muted truncate sm:whitespace-normal">२ मिनेटमा · निःशुल्क</p>
              </div>
            </div>
            <span className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 sm:px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap">
              <span className="sm:hidden">पोस्ट</span>
              <span className="hidden sm:inline">जागिर पोस्ट गर्नुहोस्</span>
              <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>

          <div className="rounded-2xl border border-primary-line bg-surface tone-card-amber px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3">
            <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
              <ToneIcon look="gem" tone="amber" icon={Store} />
              <div className="min-w-0 space-y-0.5">
                <h3 className="font-nepali text-[15px] sm:text-base font-bold text-navy leading-[1.35] truncate">
                  {hubState === 'signedOut' ? 'व्यवसाय दर्ता गर्नुहोस्' : 'विवरण बदल्नुहोस्'}
                </h3>
                <p className="font-nepali text-xs sm:text-sm text-muted truncate">
                  {hubState === 'signedOut'
                    ? 'पहिलो काम पोस्ट गरी दर्ता गर्नुहोस्'
                    : hubState === 'verified'
                      ? 'PAN: 601234567'
                      : 'PAN: 609876543'}
                </p>
              </div>
            </div>
            {hubState !== 'signedOut' && (
              <StatusChip
                tone={hubState === 'verified' ? 'verified' : 'pending'}
                label={hubState === 'verified' ? 'प्रमाणित' : 'जाँचमा'}
              />
            )}
            <ArrowRight size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
          </div>

          <div className="rounded-2xl border border-primary-line bg-surface tone-card-cyan px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3">
            <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
              <ToneIcon look="gem" tone="cyan" icon={LayoutDashboard} />
              <div className="min-w-0 space-y-0.5">
                <h3 className="font-nepali text-[15px] sm:text-base font-bold text-navy leading-[1.35] truncate">
                  ड्यासबोर्ड
                </h3>
                <p className="font-nepali text-xs sm:text-sm text-muted tabular-nums truncate">
                  {hubState === 'signedOut'
                    ? 'मोबाइल नम्बर र पासवर्डले खोल्नुहोस्'
                    : `जागिर ३ · नयाँ इच्छुक ${newCount}`}
                </p>
              </div>
            </div>
            <ArrowRight size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* 0B. Job Seeker Hub (/kaam) States */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            ०ख. Job Seeker Hub (/kaam) States
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'anonEmpty', label: 'Anon · No profile' },
                { key: 'anonWithProfile', label: 'Anon · With profile' },
                { key: 'workerAccount', label: 'Worker account' },
                { key: 'employerAccount', label: 'Employer/Admin' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSeekerAuthState(opt.key)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  seekerAuthState === opt.key
                    ? 'bg-primary border-primary text-white'
                    : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setDemoSheetMode('register');
                setDemoSheetOpen(true);
              }}
              className="min-h-[44px] px-3 py-1.5 rounded-xl border border-primary text-xs font-semibold text-primary-text bg-surface hover:bg-primary-soft cursor-pointer"
            >
              Open Auth Sheet
            </button>
            {(
              [
                { key: 'twelvePlus', label: '12+ jobs (15)' },
                { key: 'empty', label: 'Empty jobs' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSeekerJobsState(opt.key)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  seekerJobsState === opt.key
                    ? 'bg-primary-dark border-primary-dark text-white'
                    : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <KaamAccountStrip
          demoState={seekerAuthState}
          demoMaskedPhone={maskWorkerPhone(demoPhone)}
          onDemoOpenAuth={(mode) => {
            setDemoSheetMode(mode);
            setDemoSheetOpen(true);
          }}
          onDemoSignOut={() => setSeekerAuthState('anonEmpty')}
          lang="ne"
        />

        <KaamWorkerAuthSheet
          open={demoSheetOpen}
          initialMode={demoSheetMode}
          onClose={() => setDemoSheetOpen(false)}
          demoMode
          onDemoSuccess={(_mode, phone10) => {
            setDemoPhone(phone10);
            setSeekerAuthState('workerAccount');
          }}
        />

        <KaamPhotoCategoryRow stats={demoCategoryStats} lang="ne" />

        <KaamJobsListSection
          jobs={demoJobs}
          todayAd={DEMO_TODAY_AD}
          lang="ne"
        />
      </section>

      {/* 1. Employer Signed-in Header (Verified + Unverified) */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          १. Employer Signed-in Header (Verified &amp; Unverified)
        </h2>

        {/* Verified */}
        <div className="ui-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-xl font-bold text-[#1F2A37]">
                  हिमालयन मःम र भान्सा घर
                </h3>
                <StatusChip tone="verified" label="PAN प्रमाणित" />
              </div>
              <p className="text-sm text-muted tabular-nums">
                राम बहादुर · ९८४१••••२२ · काठमाडौँ
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm">
              <Edit3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>विवरण बदल्नुहोस्</span>
            </Button>
          </div>
          <div className="flex flex-wrap gap-3 pt-2 border-t border-primary-line">
            <Button type="button" variant="default" size="lg">
              <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>जागिर पोस्ट गर्नुहोस्</span>
            </Button>
            <Button type="button" variant="secondary" size="lg">
              <Briefcase size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>मेरा जागिर</span>
            </Button>
          </div>
        </div>

        {/* Unverified */}
        <div className="ui-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-xl font-bold text-[#1F2A37]">
                  नयाँ काठमाडौँ किराना पसल
                </h3>
                <StatusChip tone="pending" label="PAN जाँचमा" />
              </div>
              <p className="text-sm text-muted tabular-nums">
                सुनिता श्रेष्ठ · ९८०३••••११ · ललितपुर
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm">
              <Edit3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>विवरण बदल्नुहोस्</span>
            </Button>
          </div>
          <p className="text-xs text-[#9A5B00] leading-[1.5]">
            तपाईंको PAN जाँच हुँदैछ। प्रमाणित भएपछि तपाईंको जागिर तुरुन्तै प्रकाशित हुनेछ।
          </p>
          <div className="flex flex-wrap gap-3 pt-2 border-t border-primary-line">
            <Button type="button" variant="default" size="lg">
              <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>जागिर पोस्ट गर्नुहोस्</span>
            </Button>
            <Button type="button" variant="secondary" size="lg">
              <Briefcase size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>मेरा जागिर</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Manage My Jobs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            २. Manage My Jobs (/kaam/employer/jobs)
          </h2>
          <div className="flex gap-2">
            {(
              [
                { key: true, label: 'PAN प्रमाणित' },
                { key: false, label: 'PAN जाँचमा' },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.key)}
                type="button"
                onClick={() => setManageVerified(opt.key)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  manageVerified === opt.key
                    ? 'bg-primary border-primary text-white'
                    : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <KaamHero
          compact
          variant="employer"
          eyebrow="व्यवसाय र कामदार भर्ती"
          titleNe="मेरा जागिर र इच्छुक कामदार"
          action={
            <button type="button" className="btn-accent min-h-[48px] px-5 shrink-0">
              <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>नयाँ जागिर पोस्ट गर्नुहोस्</span>
            </button>
          }
        />

        {/* Three stat tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-primary-line bg-surface tone-card-blue p-3.5 sm:p-4 flex items-center gap-3">
            <ToneIcon tone="blue" icon={Briefcase} />
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-navy tabular-nums leading-[1.2]">३</p>
              <p className="font-nepali text-xs sm:text-sm font-semibold text-muted">जागिर</p>
            </div>
          </div>
          <div className="rounded-2xl border border-primary-line bg-surface tone-card-amber p-3.5 sm:p-4 flex items-center gap-3">
            <ToneIcon tone="amber" icon={Users} />
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-navy tabular-nums leading-[1.2]">{newCount}</p>
              <p className="font-nepali text-xs sm:text-sm font-semibold text-muted">नयाँ इच्छुक</p>
            </div>
          </div>
          <div
            className={`rounded-2xl border border-primary-line bg-surface ${
              manageVerified ? 'tone-card-green' : 'tone-card-amber'
            } p-3.5 sm:p-4 flex items-center gap-3`}
          >
            <ToneIcon tone={manageVerified ? 'green' : 'amber'} icon={manageVerified ? ShieldCheck : Clock} />
            <div>
              <p className="font-nepali text-sm sm:text-base font-extrabold text-navy leading-[1.3]">
                {manageVerified ? 'PAN प्रमाणित' : 'PAN जाँचमा'}
              </p>
              <p className="font-nepali text-xs sm:text-sm font-semibold text-muted">प्रमाणित स्थिति</p>
            </div>
          </div>
        </div>

        {/* Open job with 3px green stripe and 3 interests (1 new) */}
        <article className="rounded-2xl border border-primary-line kaam-stripe-green bg-surface p-5 space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-heading text-lg font-bold text-ink">
                होटल कुक (मःम र थकाली खाना)
              </h3>
              <StatusChip tone="verified" label="प्रकाशित" />
            </div>
            <p className="text-sm text-muted">
              काठमाडौँ · रु. २२,००० / महिना · २ दिन अघि
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-primary-line text-sm">
            <div className="flex items-center gap-2 font-semibold text-ink tabular-nums">
              <ToneIcon tone="amber" size="xs" icon={Users} />
              <span>इच्छुक: {interests.length} ({newCount} नयाँ)</span>
            </div>
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-muted tabular-nums">
              <ToneIcon tone="blue" size="xs" icon={Clock} />
              <span>१२ दिन बाँकी</span>
            </span>
          </div>

          <EmployerInterestsSection
            interests={interests}
            busyId={null}
            lang="np"
            defaultExpanded={newCount > 0}
            onUpdateStatus={(id: string, nextStatus: JobInterestStatus) =>
              setInterests((prev) =>
                prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
              )
            }
          />

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-primary-line">
            <Button type="button" variant="danger" size="lg">
              जागिर पाइयो / बन्द गर्नुहोस्
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => setSettingsOpen((v) => !v)}
            >
              <ToneIcon tone="blue" size="xs" icon={Settings} />
              <span>सेटिङ</span>
              {settingsOpen ? (
                <ChevronUp size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={() => setMoreOpen((v) => !v)}
            >
              <MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>थप</span>
            </Button>
          </div>

          {moreOpen && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-primary-line">
              <Button type="button" variant="secondary" size="sm">
                १५ दिन थप्नुहोस्
              </Button>
              <Button type="button" variant="secondary" size="sm">
                विवरण सम्पादन
              </Button>
              <Button type="button" variant="ghost" size="sm">
                <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>सार्वजनिक पेज हेर्नुहोस्</span>
              </Button>
            </div>
          )}

          {settingsOpen && (
            <div className="pt-3 border-t border-primary-line space-y-4">
              <ContactModePicker
                contactCall={contactCall}
                contactWhatsapp={contactWhatsapp}
                acceptInterest={acceptInterest}
                onChange={(next) => {
                  setContactCall(next.contactCall);
                  setContactWhatsapp(next.contactWhatsapp);
                  setAcceptInterest(next.acceptInterest);
                }}
              />
              {contactCall && (
                <div className="pt-3 border-t border-primary-line">
                  <CallHoursPicker
                    fromMin={callFromMin}
                    toMin={callToMin}
                    onChange={(from, to) => {
                      setCallFromMin(from);
                      setCallToMin(to);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </article>

        {/* Pending job (3px amber stripe) */}
        <article className="rounded-2xl border border-primary-line kaam-stripe-amber bg-surface p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold text-ink">
                पसल सहायक / क्यासियर
              </h3>
              <p className="text-sm text-muted">
                ललितपुर · रु. १८,००० / महिना · आज
              </p>
            </div>
            <StatusChip tone="pending" label="जाँचमा" />
          </div>
        </article>

        {/* Closed job (3px neutral stripe) */}
        <article className="rounded-2xl border border-primary-line kaam-stripe-neutral bg-surface p-5 space-y-3 opacity-85">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold text-ink">
                डिलिभरी राइडर
              </h3>
              <p className="text-sm text-muted">
                काठमाडौँ · रु. २०,००० / महिना · २५ दिन अघि
              </p>
            </div>
            <StatusChip tone="closed" label="बन्द" />
          </div>
        </article>
      </section>

      {/* 3. Worker Profile Form */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          ३. Worker Profile Form (/kaam/profile)
        </h2>

        <KaamHero
          compact
          variant="seeker"
          eyebrow="कामदार प्रोफाइल · निःशुल्क"
          titleNe="तपाईंको कामदार प्रोफाइल"
        />

        <div className="ui-card p-5 sm:p-7 pb-0 space-y-6">
          <div className="space-y-4">
            <h3 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text">
              <ToneIcon tone="blue" size="sm" text="१" />
              <span>तपाईंको बारेमा</span>
            </h3>
            <div className="space-y-1.5">
              <label className="block text-[15px] font-semibold text-ink">
                तपाईंको नाम <span className="text-rose-600">*</span>
              </label>
              <Input defaultValue="प्रकाश राई" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[15px] font-semibold text-ink">
                  मोबाइल नम्बर <span className="text-rose-600">*</span>
                </label>
                <Input type="tel" defaultValue="9841234567" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[15px] font-semibold text-ink">
                  जिल्ला <span className="text-rose-600">*</span>
                </label>
                <Input defaultValue="काठमाडौँ" />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-primary-line pt-5">
            <h3 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text">
              <ToneIcon tone="amber" size="sm" text="२" />
              <span>कस्तो काम</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'cook', label: 'कुक' },
                { key: 'kitchen_helper', label: 'भान्सा सहयोगी' },
                { key: 'waiter', label: 'वेटर' },
                { key: 'driver', label: 'ड्राइभर' },
              ].map((wt) => {
                const selected = selectedWorkTypes.includes(wt.key);
                return (
                  <Chip
                    key={wt.key}
                    selected={selected}
                    onClick={() =>
                      setSelectedWorkTypes((prev) =>
                        selected ? prev.filter((x) => x !== wt.key) : [...prev, wt.key],
                      )
                    }
                  >
                    {selected && <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                    <span>{wt.label}</span>
                  </Chip>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { key: 'new', label: 'नयाँ' },
                { key: '1_3y', label: '१–३ वर्ष' },
                { key: '3plus', label: '३+ वर्ष' },
              ].map((exp) => (
                <button
                  key={exp.key}
                  type="button"
                  onClick={() => setSelectedExp(exp.key)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-sm cursor-pointer ${
                    selectedExp === exp.key
                      ? 'bg-primary border-primary text-white font-semibold'
                      : 'bg-surface border-primary-line text-ink'
                  }`}
                >
                  {exp.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['daily', 'monthly'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPayType(pt)}
                  className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-sm cursor-pointer ${
                    payType === pt
                      ? 'bg-primary-dark border-primary-dark text-white font-semibold'
                      : 'bg-surface border-primary-line text-ink'
                  }`}
                >
                  {pt === 'daily' ? 'दैनिक ज्याला' : 'मासिक तलब'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-primary-line pt-5">
            <h3 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text">
              <ToneIcon tone="cyan" size="sm" text="३" />
              <span>थप</span>
            </h3>
            <div className="rounded-xl border border-[var(--tone-green-fg)]/25 bg-[var(--tone-green-bg)]/55 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-ink">
              <ToneIcon tone="green" size="xs" icon={ShieldCheck} />
              <span>तपाईंको नम्बर केवल काम दिने रोजगारदातालाई मात्र देखाइन्छ।</span>
            </div>
          </div>

          <div className="sticky bottom-0 z-20 -mx-5 sm:-mx-7 px-5 sm:px-7 py-3.5 bg-white/95 backdrop-blur border-t border-primary-line rounded-b-2xl flex flex-wrap gap-3">
            <Button type="button" variant="default" size="lg">
              <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>प्रोफाइल सेभ गर्नुहोस्</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 4. Kaam Job Detail Action Section */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          ४. Kaam Job Detail Action Section
        </h2>

        <div className="ui-card p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="font-heading text-lg font-bold text-[#1F2A37]">
              सिधै सम्पर्क गर्नुहोस्
            </h3>
            <p className="text-xs text-muted">
              फोन गर्ने समय: बिहान ८ – बेलुका ८
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            <Button type="button" variant="default" size="lg">
              <HandHeart size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>म इच्छुक छु</span>
            </Button>
            <Button type="button" variant="secondary" size="lg">
              <Phone size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>फोन गर्नुहोस्</span>
            </Button>
            <Button type="button" variant="secondary" size="lg">
              <MessageCircle size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>WhatsApp</span>
            </Button>
          </div>

          <p className="text-xs text-muted leading-[1.5] flex flex-wrap items-center gap-1.5 pt-1 border-t border-primary-line">
            <ShieldAlert className="w-3.5 h-3.5 text-primary-dark shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>कामदारले कहिल्यै पैसा तिर्नु पर्दैन।</span>
            <a href="/safety" className="text-primary-dark font-semibold hover:underline">
              रिपोर्ट गर्नुहोस् →
            </a>
          </p>
        </div>
      </section>

      {/* 5. Workers Board (/kaam/workers) */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          ५. Workers Board (/kaam/workers)
        </h2>

        <KaamHero
          compact
          variant="employer"
          eyebrow="कामदार खोज्नुहोस् · PAN प्रमाणित व्यवसायका लागि"
          titleNe="काम गर्न तयार कामदार"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              id: 'w1',
              name: 'अमित तामाङ',
              availToday: true,
              workTypes: ['cook', 'kitchen_helper'],
              place: 'काठमाडौँ, ठमेल',
              pay: 'रु. २२,००० / महिना',
              exp: '१–३ वर्ष अनुभव',
            },
            {
              id: 'w2',
              name: 'मीना गुरुङ',
              availToday: false,
              workTypes: ['waiter', 'barista', 'cashier'],
              place: 'कास्की, लेकसाइड',
              pay: 'रु. १९,००० / महिना',
              exp: '३+ वर्ष अनुभव',
            },
          ].map((w, idx) => (
            <article
              key={w.id}
              className={`ui-card p-5 flex flex-col justify-between gap-4 ${
                w.availToday ? 'kaam-stripe-green' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ToneAvatar name={w.name} tone={TONE_AVATAR_CYCLE[idx % TONE_AVATAR_CYCLE.length]} size="md" />
                    <h3 className="font-heading text-lg font-bold text-primary-text break-words">{w.name}</h3>
                  </div>
                  {w.availToday && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full tone-tile-green border border-[var(--tone-green-fg)]/25 text-xs font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>आज उपलब्ध</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {w.workTypes.map((wt) => (
                    <span
                      key={wt}
                      className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold ${TONE_TILE_CLASS[getWorkTypeTone(wt)]}`}
                    >
                      {wt === 'cook'
                        ? 'कुक'
                        : wt === 'kitchen_helper'
                          ? 'भान्सा सहयोगी'
                          : wt === 'waiter'
                            ? 'वेटर'
                            : wt === 'barista'
                              ? 'बरिस्ता'
                              : 'क्यासियर'}
                    </span>
                  ))}
                </div>

                <div className="space-y-1.5 text-sm text-ink">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
                    <span>{w.place}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-primary">{w.pay}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
                    <span className="text-muted">{w.exp}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. Post Flow Steps 1-3 (/kaam/post) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            ६. Post Field Job (/kaam/post) Steps 1–3
          </h2>
          <div className="flex flex-wrap gap-2">
            {([1, 2, 3] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPostDemoStep(s)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  postDemoStep === s
                    ? 'bg-primary border-primary text-white'
                    : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                }`}
              >
                Step {s}
              </button>
            ))}
          </div>
        </div>

        <KaamHero
          compact
          variant="employer"
          eyebrow="कामदार खोज्नुहोस् · २ मिनेटमा पोस्ट"
          titleNe="सीप वा क्षेत्रीय काम राख्नुहोस्"
          switchLink={{
            to: '/post-job',
            label: '← सामान्य जागिर पोस्ट',
          }}
        />

        <div className="space-y-2.5 px-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm font-semibold">
            {(
              [
                { n: 1 as const, numNe: '१', label: 'व्यवसाय', toneClass: 'tone-tile-blue', ring: 'ring-[var(--tone-blue-fg)]/45' },
                { n: 2 as const, numNe: '२', label: 'काम', toneClass: 'tone-tile-amber', ring: 'ring-[var(--tone-amber-fg)]/45' },
                { n: 3 as const, numNe: '३', label: 'सम्पर्क', toneClass: 'tone-tile-cyan', ring: 'ring-[var(--tone-cyan-fg)]/45' },
              ] as const
            ).map((item, idx) => (
              <span key={item.n} className="inline-flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true" className="text-muted mr-1">·</span>}
                <span className={`inline-flex items-center gap-1.5 ${postDemoStep === item.n ? 'text-navy font-bold' : 'text-muted'}`}>
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold tabular-nums ${item.toneClass} ${
                      postDemoStep === item.n ? `ring-2 ${item.ring}` : ''
                    }`}
                  >
                    {item.numNe}
                  </span>
                  <span>{item.label}</span>
                </span>
              </span>
            ))}
          </div>
          <div className="h-1.5 w-full rounded-full bg-primary-soft overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200"
              style={{ width: postDemoStep === 1 ? '33.33%' : postDemoStep === 2 ? '66.66%' : '100%' }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-primary-line bg-surface p-5 space-y-4">
          <p className="text-sm font-semibold text-navy">
            {postDemoStep === 1
              ? 'Step 1: व्यवसायको नाम, सम्पर्क व्यक्ति, मोबाइल, PAN र जिल्ला'
              : postDemoStep === 2
                ? 'Step 2: कामको प्रकार, संख्या, जिल्ला, तलब र सिफ्ट'
                : 'Step 3: सम्पर्क माध्यम, फोन गर्ने समय र पासवर्ड'}
          </p>
          <div className="pt-3 border-t border-primary-line flex items-center justify-between gap-3">
            {postDemoStep > 1 ? (
              <button
                type="button"
                onClick={() => setPostDemoStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl border border-primary-line bg-surface text-primary-text text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>पछाडि</span>
              </button>
            ) : (
              <span />
            )}
            {postDemoStep < 3 ? (
              <button
                type="button"
                onClick={() => setPostDemoStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-6 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold cursor-pointer"
              >
                <span>अर्को</span>
                <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="btn-accent min-h-[48px] px-6 text-sm">
                <span>जागिर पोस्ट गर्नुहोस्</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 7. Icon Scale Showcase (xs / sm / md / lg + IconPod) */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-bold text-primary-dark">
            ७. Icon Scale (xs / sm / md / lg · strokeWidth 1.75)
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Fixed 4-step public scale using shared <code>&lt;Icon /&gt;</code> and <code>&lt;IconPod /&gt;</code> on light and midnight surfaces.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Light panel */}
          <div className="rounded-2xl border border-primary-line bg-surface p-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Light Surface</p>
            <div className="flex flex-wrap items-end gap-5">
              {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => (
                <div key={sz} className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary-line flex items-center justify-center">
                    <Icon icon={Briefcase} size={sz} tone="blue" />
                  </div>
                  <span className="text-[11px] font-semibold text-navy tabular-nums">
                    {sz} ({ICON_SIZE_PX[sz]}px)
                  </span>
                </div>
              ))}
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/25 flex items-center justify-center">
                  <Icon icon={Star} size="sm" tone="amber" filled />
                </div>
                <span className="text-[11px] font-semibold text-navy">filled</span>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-primary-line">
              {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => (
                <div key={`pod-light-${sz}`} className="flex flex-col items-center gap-1.5">
                  <IconPod size={sz} look="soft" tone="blue" icon={ShieldCheck} />
                  <span className="text-[11px] text-muted">{sz} pod</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dark panel */}
          <div className="dark rounded-2xl border border-white/15 bg-midnight p-5 space-y-4 text-white">
            <p className="text-xs font-bold uppercase tracking-wide text-white/70">Dark / Midnight Surface</p>
            <div className="flex flex-wrap items-end gap-5">
              {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => (
                <div key={`dark-${sz}`} className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                    <Icon icon={Briefcase} size={sz} className="text-[#7EB6FF]" />
                  </div>
                  <span className="text-[11px] font-semibold text-white/90 tabular-nums">
                    {sz} ({ICON_SIZE_PX[sz]}px)
                  </span>
                </div>
              ))}
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center">
                  <Icon icon={Star} size="sm" className="text-[#FFB830]" filled />
                </div>
                <span className="text-[11px] font-semibold text-white/90">filled</span>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-white/15">
              {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => (
                <div key={`pod-dark-${sz}`} className="flex flex-col items-center gap-1.5">
                  <IconPod size={sz} look="soft" tone="blue" icon={ShieldCheck} />
                  <span className="text-[11px] text-white/75">{sz} pod</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
