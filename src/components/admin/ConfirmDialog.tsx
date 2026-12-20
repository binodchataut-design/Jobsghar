import { AlertTriangle } from 'lucide-react';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  busyLabel,
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busyLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  const iconBg =
    variant === 'primary'
      ? 'bg-primary-soft text-primary-dark'
      : variant === 'warning'
        ? 'bg-[#FEF3DC] text-[#9A5B00]'
        : 'bg-rose-50 text-rose-600';

  const confirmBtn =
    variant === 'primary'
      ? 'bg-primary-dark hover:bg-[#163B6B]'
      : variant === 'warning'
        ? 'bg-[#D97706] hover:bg-[#B45309]'
        : 'bg-rose-600 hover:bg-rose-700';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-primary-line shadow-xl p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 id="confirm-dialog-title" className="font-heading text-lg font-bold text-[#1F2A37]">
              {title}
            </h3>
            <p className="text-sm text-muted leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-[#1F2A37] cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-50 ${confirmBtn}`}
          >
            {busy ? busyLabel || 'Deleting...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
