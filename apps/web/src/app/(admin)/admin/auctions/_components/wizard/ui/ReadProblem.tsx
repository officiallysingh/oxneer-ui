'use client';

import { Button } from '@oxneer/ui';

/** Something the screen reads could not be read: said in a line, with a way to read it again. */
export function ReadProblem({
  message,
  label,
  onRetry,
}: {
  message: string;
  /** What the block is about, where the message alone does not say it to a screen reader. */
  label?: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      aria-label={label}
      data-slot="read-problem"
      className="flex flex-wrap items-center gap-3 rounded-none border border-border bg-card px-4 py-3"
    >
      <p className="min-w-0 flex-1 text-xs text-muted-foreground">{message}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
