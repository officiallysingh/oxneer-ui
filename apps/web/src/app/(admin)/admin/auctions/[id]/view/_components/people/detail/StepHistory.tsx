import { DateTime } from '@/components/common/DateTime';

import type { HistoryLine } from '../../../_lib/participant-detail';

/** Every change of a step, the oldest first: "Completed for the participant by auctioneer1 on …". */
export function StepHistory({ lines }: { lines: HistoryLine[] }) {
  if (lines.length === 0) return null;

  return (
    <ol data-slot="step-history" aria-label="History" className="space-y-1.5">
      {lines.map((line) => (
        <li key={line.key} className="text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">{line.what}</span> by {line.by} on{' '}
          <DateTime value={line.at} />
          {line.reason && <span className="block break-words">Reason: {line.reason}</span>}
        </li>
      ))}
    </ol>
  );
}
