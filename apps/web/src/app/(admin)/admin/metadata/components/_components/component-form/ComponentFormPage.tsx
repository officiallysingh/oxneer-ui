import type { ReactNode } from 'react';
import { Skeleton } from '@oxneer/ui';

import { ComponentsBreadcrumb } from '../ComponentsBreadcrumb';

interface ComponentFormPageProps {
  title: string;
  description: string;
  children: ReactNode;
}

/** The frame of the two form pages: where one is, what the page is for, the form. */
export function ComponentFormPage({ title, description, children }: ComponentFormPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5">
      <header className="flex flex-col gap-2.5">
        <ComponentsBreadcrumb current={title} />
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

/** What stands in for the form while the component is read. */
export function ComponentFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading component" className="space-y-6">
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full md:w-1/2" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-10 w-full md:w-1/2" />
      </div>
      <div className="space-y-2.5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
