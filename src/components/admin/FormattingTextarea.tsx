import { useRef } from 'react';
import { Bold, List, Pilcrow } from 'lucide-react';

export interface FormattingTextareaLabels {
  optionalTag?: string;
  bold?: string;
  bullet?: string;
  paragraph?: string;
  boldTitle?: string;
  bulletTitle?: string;
  paragraphTitle?: string;
  formatCount?: (len: number, max: number) => string;
}

export function FormattingTextarea({
  id,
  label,
  value,
  onChange,
  placeholder,
  maxLength = 5000,
  rows = 6,
  required = false,
  optional = false,
  error,
  labels,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  required?: boolean;
  optional?: boolean;
  error?: string;
  labels?: FormattingTextareaLabels;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const applySnippet = (type: 'bold' | 'bullet' | 'paragraph') => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end);

    let nextValue = value;
    let nextCursor = start;

    if (type === 'bold') {
      const inner = selected || 'important detail';
      const insertion = `**${inner}**`;
      nextValue = value.slice(0, start) + insertion + value.slice(end);
      nextCursor = start + insertion.length;
    } else if (type === 'bullet') {
      const prefix = start > 0 && value[start - 1] !== '\n' ? '\n- ' : '- ';
      const insertion = selected ? `${prefix}${selected}` : `${prefix}`;
      nextValue = value.slice(0, start) + insertion + value.slice(end);
      nextCursor = start + insertion.length;
    } else {
      const insertion = '\n\n';
      nextValue = value.slice(0, start) + insertion + value.slice(end);
      nextCursor = start + insertion.length;
    }

    onChange(nextValue.slice(0, maxLength));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const countText = labels?.formatCount
    ? labels.formatCount(value.length, maxLength)
    : `${value.length} / ${maxLength}`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-[#1F2A37]">
          {label}
          {required && <span className="ml-1 text-rose-600">*</span>}
          {optional && !required && (
            <span className="ml-1.5 text-xs font-normal text-muted">
              {labels?.optionalTag || '(optional)'}
            </span>
          )}
        </label>
        <span className="text-xs text-muted tabular-nums">{countText}</span>
      </div>

      <div
        className={`rounded-xl border bg-primary-soft overflow-hidden focus-within:bg-white transition-colors ${
          error
            ? 'border-rose-400 focus-within:border-rose-500'
            : 'border-primary-line focus-within:border-primary-hover'
        }`}
      >
        <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-primary-line bg-[#F2F7FD]">
          <button
            type="button"
            onClick={() => applySnippet('bold')}
            title={labels?.boldTitle || 'Bold selected text'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-primary-dark hover:bg-white transition-colors cursor-pointer"
          >
            <Bold className="w-3.5 h-3.5" />
            <span>{labels?.bold || 'Bold'}</span>
          </button>
          <button
            type="button"
            onClick={() => applySnippet('bullet')}
            title={labels?.bulletTitle || 'Add bullet point'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-primary-dark hover:bg-white transition-colors cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span>{labels?.bullet || 'Bullet'}</span>
          </button>
          <button
            type="button"
            onClick={() => applySnippet('paragraph')}
            title={labels?.paragraphTitle || 'Add new paragraph'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-primary-dark hover:bg-white transition-colors cursor-pointer"
          >
            <Pilcrow className="w-3.5 h-3.5" />
            <span>{labels?.paragraph || 'Paragraph'}</span>
          </button>
        </div>

        <textarea
          ref={ref}
          id={id}
          rows={rows}
          maxLength={maxLength}
          value={value}
          aria-invalid={Boolean(error)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3.5 py-2.5 bg-transparent text-sm text-[#1F2A37] placeholder:text-muted focus:outline-none resize-y"
        />
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
