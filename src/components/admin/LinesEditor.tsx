import { Plus, Trash2 } from 'lucide-react';

export function LinesEditor({
  label,
  addLabel,
  lines,
  onChange,
  placeholder,
  maxLines = 25,
}: {
  label: string;
  addLabel: string;
  lines: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  maxLines?: number;
}) {
  const handleLineChange = (idx: number, val: string) => {
    const next = [...lines];
    next[idx] = val;
    onChange(next);
  };

  const handleRemove = (idx: number) => {
    if (lines.length <= 1) {
      onChange(['']);
      return;
    }
    onChange(lines.filter((_, i) => i !== idx));
  };

  const handleAdd = () => {
    if (lines.length >= maxLines) return;
    onChange([...lines, '']);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-sm font-medium text-[#1F2A37]">
          {label} <span className="text-rose-600">*</span>
        </span>
        <span className="text-xs text-muted tabular-nums">
          {lines.filter((l) => l.trim()).length} / {maxLines} lines
        </span>
      </div>

      <div className="space-y-2">
        {lines.map((line, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={line}
              onChange={(e) => handleLineChange(idx, e.target.value)}
              placeholder={`${placeholder} #${idx + 1}`}
              aria-label={`${label} line ${idx + 1}`}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm text-[#1F2A37] placeholder:text-muted focus:outline-none focus:border-primary-hover focus:bg-white"
            />
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              title="Remove line"
              aria-label={`Remove line ${idx + 1}`}
              className="w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-xl border border-primary-line text-muted hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {lines.length < maxLines && (
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] text-primary-dark text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{addLabel}</span>
        </button>
      )}
    </div>
  );
}
