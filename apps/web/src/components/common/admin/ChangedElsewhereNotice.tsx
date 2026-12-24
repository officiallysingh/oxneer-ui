'use client';

import { useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@oxneer/ui';

interface ChangedElsewhereNoticeProps {
  /** What is being edited, in the singular and without an article: "user", "auction". */
  what: string;
  /** Reads the record again and fills the form from it. What the person typed is dropped. */
  onReload: () => void | Promise<void>;
  /**
   * Given when the form holds changes that are not saved: reads the record again and puts them
   * back on top of it. The notice then offers this first, so that a reload loses nothing unasked.
   */
  onReloadKeepingMine?: () => void | Promise<void>;
}

type Choice = 'reload' | 'keep';

/**
 * Above a form whose record someone else changed while it was open. The form is not refilled by
 * itself, and a save would be refused: the person reloads when they are ready.
 */
export function ChangedElsewhereNotice({
  what,
  onReload,
  onReloadKeepingMine,
}: ChangedElsewhereNoticeProps) {
  const [running, setRunning] = useState<Choice | null>(null);

  const run = async (choice: Choice) => {
    setRunning(choice);
    try {
      await (choice === 'keep' ? onReloadKeepingMine?.() : onReload());
    } finally {
      setRunning(null);
    }
  };
  const spinner = (choice: Choice) =>
    running === choice ? <Loader2 className="animate-spin" aria-hidden /> : null;

  return (
    <div
      data-slot="changed-elsewhere-notice"
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center"
    >
      <RefreshCw className="hidden h-4 w-4 shrink-0 text-warning sm:block" aria-hidden />
      <p className="flex-1 text-foreground">
        <span className="font-medium">Someone else changed this {what}.</span>{' '}
        {onReloadKeepingMine
          ? 'Reload before you save: a save now would be refused.'
          : 'Reload to see the latest version.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {onReloadKeepingMine ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void run('reload')}
              disabled={running !== null}
            >
              {spinner('reload')}
              Discard my changes
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void run('keep')}
              disabled={running !== null}
            >
              {spinner('keep')}
              Reload and keep my changes
            </Button>
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void run('reload')}
            disabled={running !== null}
          >
            {spinner('reload')}
            Reload
          </Button>
        )}
      </div>
    </div>
  );
}
