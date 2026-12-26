import { useMemo, useState } from 'react';
import { Check, Copy, QrCode } from 'lucide-react';
import { generateQrMatrix } from '../../../lib/qrSvg';
import { Icon } from '../../ui/icon';
import { Button } from '../../ui/button';

export function SmsQrCode({
  smsUri,
  code,
  gatewayNumber,
  lang,
}: {
  smsUri: string;
  code: string;
  gatewayNumber: string;
  lang: 'en' | 'ne';
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const qr = useMemo(() => {
    try {
      return generateQrMatrix(smsUri);
    } catch {
      return null;
    }
  }, [smsUri]);

  const copyText = async (val: string, kind: 'code' | 'phone') => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(val);
        if (kind === 'code') {
          setCopiedCode(true);
          window.setTimeout(() => setCopiedCode(false), 2000);
        } else {
          setCopiedPhone(true);
          window.setTimeout(() => setCopiedPhone(false), 2000);
        }
      }
    } catch {
      // Ignore clipboard denial
    }
  };

  return (
    <div className="rounded-2xl border border-primary-line bg-primary-soft/65 p-4 space-y-3.5">
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {qr && (
          <div className="hidden sm:flex flex-col items-center gap-1.5 shrink-0">
            <div className="p-2.5 rounded-xl bg-white border border-primary-line shadow-xs">
              <svg
                viewBox={`-3 -3 ${qr.size + 6} ${qr.size + 6}`}
                className="w-32 h-32 block"
                role="img"
                aria-label={
                  lang === 'ne'
                    ? 'फोन क्यामेराले स्क्यान गरी SMS पठाउनुहोस्'
                    : 'Scan with your phone camera to open SMS'
                }
              >
                <rect x="-3" y="-3" width={qr.size + 6} height={qr.size + 6} fill="#FFFFFF" />
                <path d={qr.svgPath} fill="#00015E" />
              </svg>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
              <Icon icon={QrCode} size="xs" tone="blue" />
              <span>{lang === 'ne' ? 'फोनले स्क्यान गर्नुहोस्' : 'Scan on phone'}</span>
            </span>
          </div>
        )}

        <div className="flex-1 w-full space-y-2.5 min-w-0">
          <div className="rounded-xl bg-surface border border-primary-line px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold text-muted">
                {lang === 'ne' ? 'पठाउने कोड (SMS Body)' : 'Verification Code (SMS Body)'}
              </span>
              <span className="font-mono text-base sm:text-lg font-extrabold tracking-wider text-navy tabular-nums">
                {code}
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => void copyText(code, 'code')}
              leadingIcon={<Icon icon={copiedCode ? Check : Copy} size="sm" tone={copiedCode ? 'green' : 'blue'} />}
            >
              <span>{copiedCode ? (lang === 'ne' ? 'कपी भयो' : 'Copied') : lang === 'ne' ? 'कोड कपी' : 'Copy Code'}</span>
            </Button>
          </div>

          <div className="rounded-xl bg-surface border border-primary-line px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold text-muted">
                {lang === 'ne' ? 'पठाउने नम्बर (Gateway SIM)' : 'Send SMS to Number'}
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-ink tabular-nums">
                {gatewayNumber}
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => void copyText(gatewayNumber, 'phone')}
              leadingIcon={<Icon icon={copiedPhone ? Check : Copy} size="sm" tone={copiedPhone ? 'green' : 'blue'} />}
            >
              <span>{copiedPhone ? (lang === 'ne' ? 'कपी भयो' : 'Copied') : lang === 'ne' ? 'नम्बर कपी' : 'Copy Number'}</span>
            </Button>
          </div>
        </div>
      </div>

      <p className="text-xs sm:text-sm font-medium text-primary-text leading-[1.5] text-center sm:text-left">
        {lang === 'ne'
          ? 'माथि राख्नुभएको त्यही SIM नम्बरबाट यो १ स्थानीय SMS पठाउनुहोस्।'
          : 'Send this 1 local SMS from the same SIM number you entered.'}
      </p>
    </div>
  );
}
