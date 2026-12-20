import { useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  HandHeart,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Chip } from '../components/ui/chip';
import { Input } from '../components/ui/input';
import { StatusChip } from '../components/kaam/StatusChip';
import { EmployerInterestsSection } from '../components/kaam/EmployerInterestsSection';
import { ContactModePicker } from '../components/kaam/ContactModePicker';
import { CallHoursPicker } from '../components/kaam/CallHoursPicker';
import type { JobInterest, JobInterestStatus } from '../types/portal';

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

  const newCount = interests.filter((i) => i.status === 'new').length;

  return (
    <div className="page-container py-7 sm:py-10 space-y-10 max-w-3xl mx-auto">
      <div className="rounded-xl border border-primary-line bg-primary-soft px-4 py-3 text-sm text-primary-dark font-semibold">
        DEV PREVIEW: Kaam UI Presentation Demo (Mock Data)
      </div>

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
        <h2 className="font-heading text-lg font-bold text-primary-dark">
          २. Manage My Jobs (/kaam/employer/jobs)
        </h2>

        {/* Summary row */}
        <div className="ui-card px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusChip tone="verified" label="PAN प्रमाणित" />
            <span className="text-sm font-semibold text-[#1F2A37] tabular-nums">
              जागिर ३ · नयाँ इच्छुक {newCount}
            </span>
          </div>
          <Button type="button" variant="default" size="compact">
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>नयाँ जागिर</span>
          </Button>
        </div>

        {/* Open job with 3 interests (1 new) */}
        <article className="ui-card p-5 space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-heading text-lg font-bold text-[#1F2A37]">
                होटल कुक (मःम र थकाली खाना)
              </h3>
              <StatusChip tone="verified" label="प्रकाशित" />
            </div>
            <p className="text-sm text-muted">
              काठमाडौँ · रु. २२,००० / महिना · २ दिन अघि
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-[#1F2A37] pt-1">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Users size={18} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
              <span>इच्छुक {interests.length}</span>
              {newCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-soft text-primary-dark text-xs font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
                  {newCount} नयाँ
                </span>
              )}
            </span>
            <span className="text-muted">· १२ दिन बाँकी</span>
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
              <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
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

        {/* Pending job */}
        <article className="ui-card p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold text-[#1F2A37]">
                पसल सहायक / क्यासियर
              </h3>
              <p className="text-sm text-muted">
                ललितपुर · रु. १८,००० / महिना · आज
              </p>
            </div>
            <StatusChip tone="pending" label="जाँचमा" />
          </div>
        </article>

        {/* Closed job */}
        <article className="ui-card p-5 space-y-3 opacity-85">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold text-[#1F2A37]">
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

        <div className="ui-card p-5 sm:p-7 pb-0 space-y-6">
          <div className="space-y-4">
            <h3 className="font-heading text-lg font-bold text-primary-dark">
              १. तपाईंको बारेमा
            </h3>
            <div className="space-y-1.5">
              <label className="block text-[15px] font-semibold text-[#1F2A37]">
                तपाईंको नाम <span className="text-rose-600">*</span>
              </label>
              <Input defaultValue="प्रकाश राई" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[15px] font-semibold text-[#1F2A37]">
                  मोबाइल नम्बर <span className="text-rose-600">*</span>
                </label>
                <Input type="tel" defaultValue="9841234567" />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[15px] font-semibold text-[#1F2A37]">
                  जिल्ला <span className="text-rose-600">*</span>
                </label>
                <Input defaultValue="काठमाडौँ" />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-primary-line pt-5">
            <h3 className="font-heading text-lg font-bold text-primary-dark">
              २. कस्तो काम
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
                      : 'bg-white border-primary-line text-[#1F2A37]'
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
                      : 'bg-white border-primary-line text-[#1F2A37]'
                  }`}
                >
                  {pt === 'daily' ? 'दैनिक ज्याला' : 'मासिक तलब'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-primary-line pt-5">
            <h3 className="font-heading text-lg font-bold text-primary-dark">
              ३. थप
            </h3>
            <p className="text-xs text-muted flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-primary-dark shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>तपाईंको नम्बर केवल काम दिने रोजगारदातालाई मात्र देखाइन्छ।</span>
            </p>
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
    </div>
  );
}
