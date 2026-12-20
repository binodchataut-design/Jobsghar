import { CheckCircle2, Clock, XCircle } from 'lucide-react';

export type KaamStatusTone = 'verified' | 'pending' | 'closed' | 'info';

export function StatusChip({
  tone,
  label,
}: {
  tone: KaamStatusTone;
  label: string;
}) {
  const styles =
    tone === 'verified'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : tone === 'pending'
        ? 'bg-[#FEF7E8] border-[#F5A623]/40 text-[#9A5B00]'
        : tone === 'closed'
          ? 'bg-primary-soft border-primary-line text-slate-700'
          : 'bg-primary-soft border-primary-line text-primary-text';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${styles}`}
    >
      {tone === 'verified' && (
        <CheckCircle2 size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      )}
      {tone === 'pending' && (
        <Clock size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      )}
      {tone === 'closed' && (
        <XCircle size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
