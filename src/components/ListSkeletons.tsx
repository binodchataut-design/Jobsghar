export function JobCardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading jobs"
      className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 flex-1">
              <div className="w-12 h-12 rounded-xl skeleton-shimmer shrink-0" />
              <div className="flex-1 space-y-2.5 pt-0.5">
                <div className="h-5 w-3/4 rounded-lg skeleton-shimmer" />
                <div className="h-4 w-1/2 rounded-lg skeleton-shimmer" />
              </div>
            </div>
            <div className="h-6 w-16 rounded-full skeleton-shimmer shrink-0" />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <div className="h-6 w-20 rounded-full skeleton-shimmer" />
              <div className="h-6 w-16 rounded-full skeleton-shimmer" />
            </div>
            <div className="h-4 w-24 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TenderRowSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading tenders" className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        >
          <div className="flex-1 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 rounded-lg skeleton-shimmer" />
              <div className="h-4 w-20 rounded-lg skeleton-shimmer" />
            </div>
            <div className="h-5 w-4/5 rounded-lg skeleton-shimmer" />
            <div className="h-4 w-2/5 rounded-lg skeleton-shimmer" />
          </div>

          <div className="flex flex-col lg:items-end gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E2ECF7]">
            <div className="h-4 w-44 rounded-lg skeleton-shimmer" />
            <div className="h-4 w-48 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
