import React, { useState } from 'react';
import { Sparkles, Undo2 } from 'lucide-react';
import { cleanCvText, cleanPastedFragment } from '../../lib/cvTextCleanup';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';

interface SmartCvTextareaProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  onChangeValue: (nextValue: string) => void;
  placeholder?: string;
  rows?: number;
  allowBullets?: boolean;
  singleParagraph?: boolean;
  headerRight?: React.ReactNode;
  footerHint?: React.ReactNode;
  className?: string;
}

export function SmartCvTextarea({
  id,
  label,
  ariaLabel,
  value,
  onChangeValue,
  placeholder,
  rows = 4,
  allowBullets = true,
  singleParagraph = false,
  headerRight,
  footerHint,
  className = '',
}: SmartCvTextareaProps) {
  const { lang } = useSiteLanguage();
  const common = SITE_COPY[lang].common;
  const rb = SITE_COPY[lang].resumeBuilder;

  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null);
  const [formattedNotice, setFormattedNotice] = useState(false);

  const runAutoFormat = (sourceText: string) => {
    const cleaned = cleanCvText(sourceText, { allowBullets, singleParagraph });
    if (cleaned !== sourceText) {
      setUndoSnapshot(sourceText);
      onChangeValue(cleaned);
      setFormattedNotice(true);
      setTimeout(() => setFormattedNotice(false), 1800);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;

    const cleanedPaste = cleanPastedFragment(pasted, { allowBullets, singleParagraph });
    const target = e.currentTarget;
    const start = target.selectionStart ?? value.length;
    const end = target.selectionEnd ?? value.length;

    const before = value.slice(0, start);
    const after = value.slice(end);
    const combinedRaw = `${before}${cleanedPaste}${after}`;
    const combinedCleaned = cleanCvText(combinedRaw, { allowBullets, singleParagraph });

    if (combinedCleaned !== value || cleanedPaste !== pasted) {
      e.preventDefault();
      setUndoSnapshot(value);
      onChangeValue(combinedCleaned);
      setFormattedNotice(true);
      setTimeout(() => setFormattedNotice(false), 1800);
    }
  };

  const handleBlur = () => {
    if (!value.trim()) return;
    runAutoFormat(value);
  };

  const handleUndo = () => {
    if (undoSnapshot === null) return;
    onChangeValue(undoSnapshot);
    setUndoSnapshot(null);
    setFormattedNotice(false);
  };

  return (
    <div className="space-y-1.5">
      {(label || headerRight || undoSnapshot !== null || value.trim().length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {label ? (
            <label htmlFor={id} className="text-xs font-medium text-ink">
              {label}
            </label>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {headerRight}

            {undoSnapshot !== null && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/25 hover:opacity-90 text-xs font-semibold text-[var(--tone-amber-fg)] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Undo2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>{common.undo}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => runAutoFormat(value)}
              disabled={!value.trim()}
              title={rb.autoFormatTitle}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF3FC] hover:bg-[#D7E9FA] disabled:opacity-40 text-xs font-semibold text-[#1E4E8C] whitespace-nowrap cursor-pointer disabled:cursor-default transition-colors"
            >
              <Sparkles className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              <span>{formattedNotice ? rb.formatted : rb.autoFormat}</span>
            </button>
          </div>
        </div>
      )}

      <textarea
        id={id}
        aria-label={ariaLabel || label}
        rows={rows}
        value={value}
        onChange={(e) => {
          onChangeValue(e.target.value);
        }}
        onPaste={handlePaste}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={`w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm leading-relaxed focus:outline-none focus:border-[#4A90D9] focus:bg-surface ${className}`}
      />

      {footerHint}
    </div>
  );
}
