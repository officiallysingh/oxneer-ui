import { Skeleton } from '@oxneer/ui';

function FieldSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

function SectionSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-10 gap-y-4 rounded-lg border border-border bg-card p-6">
      <div className="max-w-[300px] flex-[1_1_220px] space-y-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-5">{children}</div>
    </div>
  );
}

/** Shaped like the page: the name, the details with the picture, then the email. */
export function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your profile" className="space-y-4">
      <div className="space-y-2 border-b border-border pb-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <SectionSkeleton>
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
      </SectionSkeleton>
      <SectionSkeleton>
        <FieldSkeleton />
      </SectionSkeleton>
    </div>
  );
}
