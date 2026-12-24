import { AlertTriangle } from 'lucide-react';
import { IconPod } from '../ui/icon-pod';
import { Button } from '../ui/button';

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

  const iconTone =
    variant === 'primary' ? 'blue' : variant === 'warning' ? 'amber' : 'coral';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-surface rounded-2xl border border-primary-line shadow-xl p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <IconPod size="md" look="soft" tone={iconTone} icon={AlertTriangle} />
          <div className="space-y-1">
            <h3 id="confirm-dialog-title" className="font-heading text-lg font-bold text-ink">
              {title}
            </h3>
            <p className="text-sm text-muted leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={
              variant === 'primary'
                ? 'primary'
                : variant === 'warning'
                  ? 'toneSoft'
                  : 'dangerSolid'
            }
            tone={variant === 'warning' ? 'amber' : undefined}
            loading={busy}
            onClick={onConfirm}
          >
            {busy ? busyLabel || 'Deleting...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
