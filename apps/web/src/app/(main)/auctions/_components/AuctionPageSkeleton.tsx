import { Skeleton } from '@oxneer/ui';

/** The auction page while its first answers are on their way: the header, and the panel beside it. */
export function AuctionPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading auction"
      className="container mx-auto px-4 py-8 md:px-6 md:py-10"
    >
      <Skeleton className="h-4 w-24" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <div className="space-y-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-4 w-full max-w-[60ch]" />
          <Skeleton className="h-4 w-3/4 max-w-[60ch]" />
          <Skeleton className="h-72 w-full rounded-xl lg:hidden" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
        <Skeleton className="hidden h-72 w-full rounded-xl lg:block" />
      </div>
    </div>
  );
}
