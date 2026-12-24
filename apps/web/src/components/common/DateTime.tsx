'use client';

import { cn } from '@oxneer/ui';

import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { formatAuctionTime, formatDateTime, type Instant } from '@/lib/format';

interface DateTimeProps {
  /** An instant from the backend. Nothing to show renders a dash. */
  value: Instant | null | undefined;
  /**
   * The auction's own zone (`settings.timeZone`), where the auction's time matters: the schedule
   * and the deadlines. It is shown beside the viewer's time when the two clocks differ.
   */
  auctionZone?: string;
  className?: string;
}

/**
 * A time in the viewer's zone: "20 Dec 2026, 11:30 AM IST". With `auctionZone`, and a viewer in
 * another zone: "20 Dec 2026, 10:00 AM GST (your time) · 20 Dec 2026, 11:30 AM IST (auction time)".
 */
export function DateTime({ value, auctionZone, className }: DateTimeProps) {
  const viewerZone = useViewerTimeZone();
  if (!value) return <span className={cn('text-muted-foreground', className)}>—</span>;

  const iso = new Date(value).toISOString();
  const yours = formatDateTime(value, viewerZone);
  const auctions = auctionZone ? formatAuctionTime(value, viewerZone, auctionZone) : null;

  return (
    <time data-slot="date-time" dateTime={iso} className={cn('tabular-nums', className)}>
      {auctions ? (
        // Each time stays whole, so a narrow screen breaks the line between the two.
        <>
          <span className="whitespace-nowrap">{yours} (your time)</span>
          {' · '}
          <span className="whitespace-nowrap">{auctions} (auction time)</span>
        </>
      ) : (
        <span className="whitespace-nowrap">{yours}</span>
      )}
    </time>
  );
}
