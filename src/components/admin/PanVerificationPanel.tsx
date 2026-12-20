import { useState } from 'react';
import { Check, Copy, ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';

export const IRD_PAN_SEARCH_URL = 'https://ird.gov.np/pan-search/';

export function PanVerificationPanel({
  panNumber,
  contactName,
  contactPhone,
  loading = false,
  loadError = '',
  panVerified,
  onToggleVerified,
  updatingVerified = false,
  checkboxId,
  blockingError = '',
  showCheckbox = true,
}: {
  panNumber?: string;
  contactName?: string;
  contactPhone?: string;
  loading?: boolean;
  loadError?: string;
  panVerified: boolean;
  onToggleVerified?: (next: boolean) => void;
  updatingVerified?: boolean;
  checkboxId?: string;
  blockingError?: string;
  showCheckbox?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyPan = async () => {
    if (!panNumber) return;
    try {
      await navigator.clipboard.writeText(panNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
      try {
        const el = document.createElement('textarea');
        el.value = panNumber;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore clipboard unavailability
      }
    }
  };

  return (
    <div className="rounded-2xl border border-[#CBEAD7] bg-[#F4FBF7] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {panVerified ? (
            <ShieldCheck className="w-4 h-4 text-[#146C3B] shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[#9A5B00] shrink-0" aria-hidden="true" />
          )}
          <span className="text-xs font-bold uppercase tracking-wide text-primary-dark">
            Private PAN Verification (Admin Only)
          </span>
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            panVerified
              ? 'bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7]'
              : 'bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/40'
          }`}
        >
          {panVerified ? 'PAN verified' : 'PAN unverified'}
        </span>
      </div>

      {loading ? (
        <p className="text-xs sm:text-sm text-muted">Loading private PAN details...</p>
      ) : loadError ? (
        <p className="text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {loadError}
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-muted">PAN Number:</span>
            {panNumber ? (
              <>
                <code className="px-2.5 py-1 rounded-lg bg-white border border-primary-line font-mono text-sm font-bold text-primary-dark tracking-wider select-all">
                  {panNumber}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPan}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-white hover:bg-primary-soft border border-primary-line text-xs font-semibold text-primary-dark cursor-pointer transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <span className="text-xs font-medium text-amber-800">
                No PAN stored in submissionContacts
              </span>
            )}

            <a
              href={IRD_PAN_SEARCH_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-primary-soft hover:bg-primary-tint border border-[#D4E6FA] text-xs font-semibold text-primary-dark transition-colors"
            >
              <span>Check PAN on IRD</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>

          {(contactName || contactPhone) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              {contactName && (
                <span>
                  Contact Person: <strong className="text-[#1F2A37]">{contactName}</strong>
                </span>
              )}
              {contactPhone && (
                <span>
                  Phone:{' '}
                  <strong className="text-[#1F2A37] tabular-nums">{contactPhone}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {showCheckbox && onToggleVerified && (
        <div className="pt-1 border-t border-[#CBEAD7]/70 space-y-1.5">
          <label
            htmlFor={checkboxId}
            className="inline-flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-primary-line hover:border-primary cursor-pointer select-none"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={panVerified}
              disabled={updatingVerified}
              onChange={(e) => onToggleVerified(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded shrink-0"
            />
            <span className="text-sm font-semibold text-[#1F2A37]">
              PAN verified
              {updatingVerified ? ' (saving...)' : ''}
            </span>
          </label>

          {blockingError ? (
            <p role="alert" className="text-xs font-semibold text-rose-700">
              {blockingError}
            </p>
          ) : !panVerified ? (
            <p className="text-xs font-medium text-[#9A5B00]">
              Publish / Approve is blocked for Skilled &amp; Field jobs until PAN verified is
              ticked.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
