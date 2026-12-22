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
      ? 'tone-tile-green border-[var(--tone-green-fg)]/25'
      : tone === 'pending'
        ? 'tone-tile-amber border-[var(--tone-amber-fg)]/25'
        : tone === 'closed'
          ? 'bg-primary-soft border-primary-line text-ink'
          : 'tone-tile-blue border-[var(--tone-blue-fg)]/25';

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
