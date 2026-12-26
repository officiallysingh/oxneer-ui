import type { ComponentProps } from 'react';
import { cn } from '@oxneer/ui';

export type NoticeTone = 'warning' | 'destructive' | 'muted';

/** The border and the tint of a notice, by what it says. */
export const NOTICE_TONE: Record<NoticeTone, string> = {
  warning: 'border-warning/40 bg-warning/10',
  destructive: 'border-destructive/40 bg-destructive/10',
  muted: 'border-border bg-muted/40',
};

/**
 * Where the notice stands. One of the page (above the tabs, above a tab's cards) is sharp like
 * the page's other outermost boxes; one inside a card, a sheet or a dialog takes the theme's
 * radius (design/DESIGN.md).
 */
type NoticeLevel = 'page' | 'inside';

/** The classes of a notice, for an element that is not a plain box: a list item, a section. */
export function noticeClasses(tone: NoticeTone, level: NoticeLevel = 'inside'): string {
  return cn(
    'border text-sm text-foreground',
    NOTICE_TONE[tone],
    level === 'page' ? 'rounded-none px-4 py-3' : 'rounded-md px-3 py-2',
  );
}

interface NoticeProps extends ComponentProps<'div'> {
  tone: NoticeTone;
  level?: NoticeLevel;
}

/**
 * A bordered, tinted box for what the reader must not miss beside the content: a warning before
 * an action, why something is not shown, what a rejection said. Whether it is announced
 * (`role="alert"`, `role="status"`) is the caller's to say.
 */
export function Notice({ tone, level = 'inside', className, ...props }: NoticeProps) {
  return (
    <div data-slot="notice" className={cn(noticeClasses(tone, level), className)} {...props} />
  );
}
