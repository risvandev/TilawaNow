export default function ReaderLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 md:px-6" aria-busy="true" aria-label="Loading">
      <div className="mx-auto h-8 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="mx-auto mt-3 h-4 w-32 animate-pulse rounded bg-muted" />
      <div className="mt-12 space-y-10">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-3">
            <div className="ml-auto h-7 w-4/5 animate-pulse rounded bg-muted" />
            <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
