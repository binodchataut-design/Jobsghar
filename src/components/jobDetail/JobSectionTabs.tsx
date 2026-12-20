export interface JobSectionTab {
  id: string;
  label: string;
}

export function JobSectionTabs({
  tabs,
  activeId,
  stickyTopPx,
  ariaLabel,
  onSelect,
}: {
  tabs: JobSectionTab[];
  activeId: string;
  stickyTopPx: number;
  ariaLabel: string;
  onSelect: (id: string) => void;
}) {
  if (tabs.length < 3) return null;

  return (
    <nav
      aria-label={ariaLabel}
      style={{ top: `${stickyTopPx}px` }}
      className="sticky z-20 glass-chrome border-y sm:border sm:rounded-2xl -mx-4 px-4 sm:mx-0 sm:px-3 py-1.5 print:hidden"
    >
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <a
              key={tab.id}
              href={`#${tab.id}`}
              aria-current={active ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onSelect(tab.id);
              }}
              className={`inline-flex items-center min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                active
                  ? 'bg-primary-tint text-primary border border-primary/30'
                  : 'text-muted border border-transparent hover:text-primary hover:bg-primary-soft'
              }`}
            >
              {tab.label}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
