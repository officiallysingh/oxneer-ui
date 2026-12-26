'use client';

import { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@oxneer/ui';

interface PageNoteProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  icon: LucideIcon;
  title: string;
  /** The buttons and links under the words. */
  action?: React.ReactNode;
  /**
   * The note took the place of what had the keyboard (a form that was sent): its heading takes
   * the keyboard, which is also how a screen reader comes to say it.
   */
  takesFocus?: boolean;
}

/**
 * A page that has one thing to say in place of its content: an icon, the page's heading, a few
 * lines and what can be done. Long words of somebody else (an auctioneer's reason) break inside
 * the note and do not widen a phone's screen.
 */
export function PageNote({
  icon: Icon,
  title,
  action,
  takesFocus = false,
  className,
  children,
  ...props
}: PageNoteProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) heading.current?.focus();
  }, [takesFocus]);

  return (
    <div
      data-slot="page-note"
      className={cn('flex min-h-[60vh] items-center justify-center px-4', className)}
      {...props}
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-2.5 py-14 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-display text-[17px] font-semibold text-foreground outline-hidden"
        >
          {title}
        </h1>
        <div className="w-full space-y-1.5 text-[13px] break-words text-muted-foreground">
          {children}
        </div>
        {action && <div className="mt-1.5">{action}</div>}
      </div>
    </div>
  );
}
