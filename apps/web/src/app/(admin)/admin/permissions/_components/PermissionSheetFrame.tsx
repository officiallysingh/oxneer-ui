import type { ReactNode } from 'react';
import { SheetDescription, SheetTitle } from '@oxneer/ui';

interface PermissionSheetFrameProps {
  title: string;
  description: string;
  /** Footer: a status on the left, the buttons on the right. Left out when nothing can be saved. */
  footer?: ReactNode;
  children: ReactNode;
}

/** Header, scrolling body and footer of the permission sheet. */
export function PermissionSheetFrame({
  title,
  description,
  footer,
  children,
}: PermissionSheetFrameProps) {
  return (
    <>
      <div className="border-b border-border px-6 py-5 pr-12">
        <SheetTitle className="font-display text-xl font-semibold">{title}</SheetTitle>
        <SheetDescription className="mt-1 text-[13px]">{description}</SheetDescription>
      </div>
      <div className="flex flex-1 flex-col gap-[18px] overflow-y-auto px-6 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-3.5">
          {footer}
        </div>
      )}
    </>
  );
}
