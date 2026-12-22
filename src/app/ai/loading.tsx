export default function AILoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-busy="true" aria-label="Loading Ask AI">
      <div className="h-14 border-b border-border" />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4">
        <div className="h-8 w-72 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-56 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="px-3 pb-5">
        <div className="mx-auto h-[104px] max-w-3xl animate-pulse rounded-[1.75rem] bg-muted" />
      </div>
    </div>
  );
}
