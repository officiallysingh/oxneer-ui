import type { ReactNode } from 'react';
import { SheetDescription, SheetTitle, Skeleton } from '@oxneer/ui';

interface RoleSheetHeaderProps {
  title: string;
  description: string;
}

/** The head of the role sheet. The close button of the sheet sits to its right. */
export function RoleSheetHeader({ title, description }: RoleSheetHeaderProps) {
  return (
    <div className="border-b border-border px-6 py-5 pr-12">
      <SheetTitle className="font-display text-xl font-semibold">{title}</SheetTitle>
      <SheetDescription className="mt-1 text-[13px]">{description}</SheetDescription>
    </div>
  );
}

/** The scrolling middle of the role sheet. */
export function RoleSheetBody({ children }: { children: ReactNode }) {
  return <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>;
}

interface RoleSheetFooterProps {
  /** What is not saved yet, on the left. */
  status: ReactNode;
  /** The buttons, on the right. */
  children: ReactNode;
}

export function RoleSheetFooter({ status, children }: RoleSheetFooterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-3.5">
      {/* On a phone the status has a line of its own, so that the buttons stay side by side. */}
      <div className="min-w-0 basis-full text-[13px] text-muted-foreground sm:flex-[1_1_200px]">
        {status}
      </div>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

/** The sheet while a role is read: the shape of the form that follows. */
export function RoleFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the role" className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-border px-6 py-5">
        <SheetTitle className="sr-only">Role</SheetTitle>
        <SheetDescription className="sr-only">The role is loading.</SheetDescription>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3 w-72" />
      </div>
      <div className="flex-1 space-y-5 px-6 py-5">
        {[0, 1, 2].map((field) => (
          <div key={field} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    </div>
  );
}
