export default function ReadLoading() {
  return (
    <div className="mx-auto w-full max-w-[1800px] px-4 pb-12 pt-5 md:px-6" aria-busy="true" aria-label="Loading">
      <div className="mb-9 flex gap-2 overflow-hidden">
        <div className="h-9 w-44 shrink-0 animate-pulse rounded-lg bg-muted md:w-56" />
        {[56, 110, 80, 90, 90, 64].map((w, i) => (
          <div key={i} className="h-9 shrink-0 animate-pulse rounded-lg bg-muted" style={{ width: w }} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i}>
            <div className="aspect-video animate-pulse rounded-xl bg-muted" />
            <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
