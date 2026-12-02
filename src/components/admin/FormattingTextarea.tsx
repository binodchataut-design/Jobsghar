import { useRef } from 'react';
import { Bold, List, Pilcrow } from 'lucide-react';

export function FormattingTextarea({
  id,
  label,
  value,
  onChange,
  placeholder,
  maxLength = 5000,
  rows = 6,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  required?: boolean;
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

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-[#1F2A37]">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        <span className="text-xs text-[#6B7A8C] tabular-nums">
          {value.length} / {maxLength}
        </span>
      </div>

      <div className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] overflow-hidden focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
        <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-[#E2ECF7] bg-[#F2F7FD]">
          <button
            type="button"
            onClick={() => applySnippet('bold')}
            title="Bold selected text"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#1E4E8C] hover:bg-white transition-colors cursor-pointer"
          >
            <Bold className="w-3.5 h-3.5" />
            <span>Bold</span>
          </button>
          <button
            type="button"
            onClick={() => applySnippet('bullet')}
            title="Add bullet point"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#1E4E8C] hover:bg-white transition-colors cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span>Bullet</span>
          </button>
          <button
            type="button"
            onClick={() => applySnippet('paragraph')}
            title="Add new paragraph"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#1E4E8C] hover:bg-white transition-colors cursor-pointer"
          >
            <Pilcrow className="w-3.5 h-3.5" />
            <span>Paragraph</span>
          </button>
        </div>

        <textarea
          ref={ref}
          id={id}
          rows={rows}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3.5 py-2.5 bg-transparent text-sm text-[#1F2A37] placeholder:text-[#6B7A8C] focus:outline-none resize-y"
        />
      </div>
    </div>
  );
}
