'use client';

import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@oxneer/ui';

interface NotReadProps {
  /** The name the part goes by in the page (`data-slot`). */
  slot: string;
  /** What could not be read, in a sentence. */
  children: ReactNode;
  onRetry: () => void;
}

/**
 * A part of the page that could not be read, said in that part's place with a way to read it
 * again. The rest of the page stands: only this part is missing.
 */
export function NotRead({ slot, children, onRetry }: NotReadProps) {
  return (
    <div
      data-slot={slot}
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3"
    >
      <p className="text-sm text-muted-foreground">{children}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </div>
  );
}
