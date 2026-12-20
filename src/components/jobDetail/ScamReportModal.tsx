import { useEffect, useState } from 'react';
import { CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import {
  SCAM_REPORT_REASONS,
  submitScamReport,
  type ScamReportReason,
  type ScamReportSection,
} from '../../lib/scamReports';
import { useSiteLanguage } from '../../lib/i18n';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

const REASON_LABELS: Record<ScamReportReason, { ne: string; en: string }> = {
  asked_money: {
    ne: 'कामको लागि पैसा मागियो',
    en: 'Asked for money to get the job',
  },
  advance_fee: {
    ne: 'दर्ता / तालिम / अग्रिम शुल्क मागियो',
    en: 'Asked for advance, registration, or training fee',
  },
  fake_company: {
    ne: 'नक्कली कम्पनी वा ठेगाना',
    en: 'Fake company or suspicious contact',
  },
  foreign_job_fee: {
    ne: 'विदेश रोजगारीको नाममा शुल्क वा कागजात मागियो',
    en: 'Foreign job fee or passport/ID demanded',
  },
  wrong_details: {
    ne: 'गलत वा भ्रामक विवरण',
    en: 'Wrong or misleading job details',
  },
  other: {
    ne: 'अन्य कारण',
    en: 'Other issue',
  },
};

export interface ScamReportModalProps {
  open: boolean;
  onClose: () => void;
  jobId?: string;
  jobTitle: string;
  company: string;
  section: ScamReportSection;
}

export default function ScamReportModal({
  open,
  onClose,
  jobId,
  jobTitle,
  company,
  section,
}: ScamReportModalProps) {
  const { lang } = useSiteLanguage();
  const [reason, setReason] = useState<ScamReportReason>('asked_money');
  const [details, setDetails] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    const res = await submitScamReport(
      {
        jobId,
        jobTitle,
        company,
        section,
        reason,
        details,
        reporterPhone,
        honeypot,
      },
      lang
    );

    setSubmitting(false);
    if (res.ok) {
      setSubmitted(true);
      setDetails('');
      setReporterPhone('');
      return;
    }
    setError(res.error);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A37]/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scam-report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E2ECF7] shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary-dark flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="scam-report-modal-title"
                className="font-heading text-base sm:text-lg font-bold text-primary-dark leading-[1.4]"
              >
                यो जागिर रिपोर्ट गर्नुहोस्
              </h2>
              <p className="text-xs text-muted">Report this job</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-muted hover:text-primary-dark hover:bg-primary-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl bg-primary-soft/70 border border-[#DCEBFA] px-3.5 py-2.5 text-xs sm:text-sm text-primary-dark leading-[1.5]">
          कामदारले कहिल्यै पैसा तिर्नु पर्दैन।
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary-soft text-primary mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="font-heading text-lg font-bold text-primary-dark leading-[1.45]">
              धन्यवाद। हामी जाँच गर्छौं।
            </p>
            <p className="text-sm text-muted">Thank you. We will review this report.</p>
            <div className="pt-2">
              <Button type="button" onClick={onClose}>
                बन्द गर्नुहोस् / Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Honeypot */}
            <div aria-hidden="true" className="absolute -left-[9999px] opacity-0 pointer-events-none">
              <label htmlFor="scam-hp-field">Website</label>
              <input
                id="scam-hp-field"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-[#1F2A37] leading-[1.45]">
                रिपोर्टको कारण छान्नुहोस् <span className="text-xs font-normal text-muted">(Reason)</span>
              </legend>
              <div className="space-y-2">
                {SCAM_REPORT_REASONS.map((key) => {
                  const label = REASON_LABELS[key];
                  const selected = reason === key;
                  return (
                    <label
                      key={key}
                      className={`flex items-start gap-3 min-h-[44px] px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-primary-soft border-primary text-primary-dark'
                          : 'bg-white border-[#E2ECF7] hover:bg-[#F8FBFF] text-[#1F2A37]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="scam-report-reason"
                        value={key}
                        checked={selected}
                        onChange={() => setReason(key)}
                        className="mt-1 h-4 w-4 accent-primary shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-[1.45]">
                          {label.ne}
                        </span>
                        <span className="block text-xs text-muted">{label.en}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-1.5">
              <label
                htmlFor="scam-report-details"
                className="block text-sm font-semibold text-[#1F2A37] leading-[1.45]"
              >
                थप विवरण (ऐच्छिक){' '}
                <span className="text-xs font-normal text-muted">· Details (optional)</span>
              </label>
              <textarea
                id="scam-report-details"
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="के भयो लेख्नुहोस्... / What happened?"
                className="w-full rounded-xl border border-[#E2ECF7] bg-white px-3.5 py-2.5 text-sm text-[#1F2A37] placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="scam-report-phone"
                className="block text-sm font-semibold text-[#1F2A37] leading-[1.45]"
              >
                तपाईंको फोन नम्बर (ऐच्छिक){' '}
                <span className="text-xs font-normal text-muted">· Your phone (optional)</span>
              </label>
              <Input
                id="scam-report-phone"
                type="tel"
                inputMode="tel"
                maxLength={20}
                value={reporterPhone}
                onChange={(e) => setReporterPhone(e.target.value)}
                placeholder="98XXXXXXXX"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-800 leading-[1.5]"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <Button type="button" variant="outline" onClick={onClose}>
                रद्द / Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>पठाउनुहोस् / Submit</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
