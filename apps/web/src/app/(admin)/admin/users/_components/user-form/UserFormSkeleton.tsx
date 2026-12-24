import { cn, Skeleton } from '@oxneer/ui';

const SECTIONS = [
  { title: 'w-16', fields: 3 },
  { title: 'w-20', fields: 2 },
  { title: 'w-32', fields: 3 },
];

/** The edit page while the user is read: the header and the form's cards, in their places. */
export function UserFormSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading user"
      className="mx-auto flex w-full max-w-[1080px] flex-col gap-5"
    >
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-40" />
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
      </div>
      {SECTIONS.map((section) => (
        <div
          key={section.title}
          className="grid gap-6 rounded-xl border border-border bg-card p-6 md:grid-cols-[240px_1fr]"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className={cn('h-5', section.title)} />
            <Skeleton className="h-4 w-44" />
          </div>
          <div className="flex flex-col gap-4">
            {Array.from({ length: section.fields }, (_, index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
