'use client';

import { useState } from 'react';
import { Loader2, Users } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@oxneer/ui';

interface ConflictDialogProps {
  /** A save was refused with `resource-changed`: someone changed the record after it was opened. */
  open: boolean;
  /** What is being edited, in the singular and without an article: "user", "auction". */
  what: string;
  /** Reads the record again and puts what the person typed back on top of it. */
  onReloadKeepingMine: () => void | Promise<void>;
  /** Reads the record again and drops what the person typed. */
  onDiscardMine: () => void | Promise<void>;
}

type Choice = 'keep' | 'discard';

/**
 * The answer to a save the backend refused because the record changed meanwhile. Nothing was
 * saved, and nothing is sent again by itself: the person chooses, then saves again.
 *
 * It closes only by one of its two choices, so its parent decides when it is open.
 */
export function ConflictDialog({
  open,
  what,
  onReloadKeepingMine,
  onDiscardMine,
}: ConflictDialogProps) {
  const [running, setRunning] = useState<Choice | null>(null);

  const run = async (choice: Choice) => {
    setRunning(choice);
    try {
      await (choice === 'keep' ? onReloadKeepingMine() : onDiscardMine());
    } finally {
      setRunning(null);
    }
  };

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="mb-1 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning/15">
              <Users className="h-4 w-4 text-warning" aria-hidden />
            </div>
            <AlertDialogTitle className="font-display text-lg">
              Someone else changed this {what}
            </AlertDialogTitle>
          </div>
          <AlertDialogDescription className="font-body text-sm text-muted-foreground sm:pl-12">
            Your changes were not saved. Reload to get the latest version. You can keep what you
            typed and save again, or discard it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => void run('discard')} disabled={running !== null}>
            {running === 'discard' && <Loader2 className="animate-spin" aria-hidden />}
            Discard my changes
          </Button>
          <Button onClick={() => void run('keep')} disabled={running !== null} autoFocus>
            {running === 'keep' && <Loader2 className="animate-spin" aria-hidden />}
            Reload and keep my changes
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
