'use client';

import { Countdown } from '@/components/common/Countdown';
import { DateTime } from '@/components/common/DateTime';

import type { BrowseTiming } from './browse-timing';

interface BrowseTimingValueProps {
  timing: Exclude<BrowseTiming, { kind: 'NONE' }>;
  className?: string;
}

/**
 * The time of a card: a countdown to the close or to a start within a day, a date for a later
 * start. Once a countdown is over the status has still to follow, at the list's next read: until
 * then it says what is about to happen, not "Ended".
 */
export function BrowseTimingValue({ timing, className }: BrowseTimingValueProps) {
  if (timing.kind === 'STARTS_AT') return <DateTime value={timing.at} className={className} />;
  return (
    <Countdown
      to={timing.at}
      ended={timing.kind === 'CLOSES_IN' ? 'Closing…' : 'Starting…'}
      className={className}
    />
  );
}
