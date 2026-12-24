'use client';

import type { ReactNode } from 'react';
import { cn } from '@oxneer/ui';

import { useNow } from '@/hooks/useNow';
import { formatTimeLeft, type Instant } from '@/lib/format';
import { POLL } from '@/lib/polling';

interface CountdownProps {
  /**
   * The instant counted down to, as the last answer gave it. A soft close moves the close, so
   * pass `closesAt` of every poll: the countdown follows it.
   */
  to: Instant;
  /** How far the server's clock is ahead of the device's (`serverClockOffset`). */
  clockOffsetMs?: number;
  /** Shown once the instant has passed. The backend decides what is still allowed, not this. */
  ended?: ReactNode;
  className?: string;
}

/** The time left until an instant: "4d 20h", "3h 12m", "12m 05s". It moves once a second. */
export function Countdown({ to, clockOffsetMs = 0, ended = 'Ended', className }: CountdownProps) {
  const now = useNow(POLL.clock);
  const left = new Date(to).getTime() - (now.getTime() + clockOffsetMs);

  return (
    // The server renders this a moment before the browser does, so the two texts can differ.
    <span
      data-slot="countdown"
      role="timer"
      className={cn('whitespace-nowrap tabular-nums', className)}
      suppressHydrationWarning
    >
      {left > 0 ? formatTimeLeft(left) : ended}
    </span>
  );
}
