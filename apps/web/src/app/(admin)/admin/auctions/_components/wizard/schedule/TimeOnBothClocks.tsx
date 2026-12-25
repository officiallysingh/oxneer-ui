'use client';

import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { formatDateTime, showSameClock } from '@/lib/format';

/**
 * A time of the auction on its own clock, with the viewer's time beside it where their clock
 * shows another: "Closes 20 Dec 2027, 12:00 PM IST · Your time: 20 Dec 2027, 10:30 AM GST".
 */
export function TimeOnBothClocks({
  lead,
  instant,
  zone,
}: {
  /** What the time is, before it: "Closes". */
  lead?: string;
  instant: Date;
  /** The auction's zone. */
  zone: string;
}) {
  const viewerZone = useViewerTimeZone();
  const onAuctionClock = [lead, formatDateTime(instant, zone)].filter(Boolean).join(' ');
  const text = showSameClock(instant, viewerZone, zone)
    ? onAuctionClock
    : `${onAuctionClock} · Your time: ${formatDateTime(instant, viewerZone)}`;

  return <p className="text-[11px] leading-snug text-muted-foreground tabular-nums">{text}</p>;
}
