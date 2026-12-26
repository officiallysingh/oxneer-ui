import { Button } from '@oxneer/ui';

import { partProblemOf } from '../../../_lib/participant-detail';

interface PartProblemNoteProps {
  /** Why the read failed: the query's `error`. */
  problem: unknown;
  /** What was being read, in the plural: "answers", "files". */
  what: string;
  onRetry: () => void;
}

/** One part of the detail that could not be read: the rest of the step stays as it is. */
export function PartProblemNote({ problem, what, onRetry }: PartProblemNoteProps) {
  const { text, canRetry } = partProblemOf(problem, what);

  return (
    <p role="alert" data-slot="part-problem" className="text-sm text-destructive">
      {text}
      {canRetry && (
        <Button variant="link" size="sm" className="ml-1 h-auto p-0" onClick={onRetry}>
          Read again
        </Button>
      )}
    </p>
  );
}
