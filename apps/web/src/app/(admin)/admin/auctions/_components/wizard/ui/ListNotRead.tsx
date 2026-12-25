'use client';

import { Button } from '@oxneer/ui';

/** Said in place of choices the backend's list could not be read for, with a way to read again. */
export function ListNotRead({ what, onReadAgain }: { what: string; onReadAgain: () => void }) {
  return (
    <div
      data-slot="list-not-read"
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-background px-3 py-2"
    >
      <p className="min-w-0 flex-1 text-xs text-muted-foreground">{what} could not be read.</p>
      <Button type="button" variant="outline" size="sm" onClick={onReadAgain}>
        Try again
      </Button>
    </div>
  );
}
