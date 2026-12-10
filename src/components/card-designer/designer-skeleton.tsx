/** Grey placeholder shown for a split second while the designer loads. */
export function DesignerSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_360px]" aria-busy>
      <div className="mx-auto h-[30rem] w-full max-w-[320px] animate-pulse rounded-[28px] bg-muted md:order-last md:max-w-none" />
      <div className="space-y-4">
        <div className="h-4 w-1/2 animate-pulse rounded-full bg-muted" />
        <div className="h-80 animate-pulse rounded-3xl bg-card/80" />
      </div>
    </div>
  );
}
