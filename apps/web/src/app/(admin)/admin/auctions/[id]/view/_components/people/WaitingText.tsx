import type { ComponentProps } from 'react';
import { cn } from '@oxneer/ui';

/**
 * A sentence about what waits for the viewer. A dot carries the warning colour: as the colour of
 * the text itself it is too faint on a card in the light theme (design/contrast.md).
 */
export function WaitingText({ className, children, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="waiting-text"
      className={cn(
        'inline-flex items-start gap-1.5 text-sm font-medium text-foreground',
        className,
      )}
      {...props}
    >
      <span aria-hidden className="mt-1.75 size-1.5 shrink-0 rounded-full bg-warning" />
      <span>{children}</span>
    </span>
  );
}
