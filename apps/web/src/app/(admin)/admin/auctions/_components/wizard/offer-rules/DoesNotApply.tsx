import type { AuctionMechanismName } from '@oxneer/api';
import { cn } from '@oxneer/ui';

import { AUCTION_OF } from '../../../_lib/wizard/offer-rules';

/**
 * Said of a rule a change of the mechanism left behind: the backend deletes nothing, and the
 * auction cannot be published while it is held.
 */
export function DoesNotApply({ mechanism }: { mechanism: AuctionMechanismName }) {
  return (
    <span className="basis-full text-[11px] text-warning">
      Does not apply to {AUCTION_OF[mechanism]}: delete it.
    </span>
  );
}

/** What a refused change of a row said, in the backend's sentence. */
export function RowProblem({
  message,
  className,
}: {
  message: string | null | undefined;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p role="alert" className={cn('text-[11px] text-destructive', className)}>
      {message}
    </p>
  );
}
