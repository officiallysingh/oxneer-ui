/**
 * Times, as every screen shows them: `20 Dec 2026, 11:30 AM IST`. The backend answers every time
 * as an instant with an offset; the zone it is shown in is the viewer's, and beside it the
 * auction's own (`settings.timeZone`) where the two clocks differ.
 *
 * A time inside a text the server wrote (an error's `detail`, an evaluation) is shown as it is and
 * never parsed.
 */

/** An instant from the wire (`2026-12-20T10:00:00+05:30`) or a `Date`. */
export type Instant = string | Date;

type Parts = Record<Intl.DateTimeFormatPartTypes, string>;

// en-IN gives the day before the month and the short names people here know: IST, GST.
const LOCALE = 'en-IN';
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known) return known;

  const formatter = new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
    timeZoneName: 'short',
  });
  formatters.set(timeZone, formatter);
  return formatter;
}

function partsOf(instant: Instant, timeZone: string): Parts {
  const parts = {} as Parts;
  for (const part of formatterOf(timeZone).formatToParts(new Date(instant))) {
    parts[part.type] = part.value;
  }
  return parts;
}

function dateOf(parts: Parts): string {
  return `${parts.day} ${parts.month} ${parts.year}`;
}

function clockOf(parts: Parts): string {
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod.toUpperCase()}`;
}

/** The zone of this device, as the client sends it in `X-Time-Zone`. */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** `20 Dec 2026, 11:30 AM IST` */
export function formatDateTime(instant: Instant, timeZone: string): string {
  const parts = partsOf(instant, timeZone);
  return `${dateOf(parts)}, ${clockOf(parts)} ${parts.timeZoneName}`;
}

/** `20 Dec 2026` */
export function formatDate(instant: Instant, timeZone: string): string {
  return dateOf(partsOf(instant, timeZone));
}

/** `11:30 AM IST` */
export function formatTimeOfDay(instant: Instant, timeZone: string): string {
  const parts = partsOf(instant, timeZone);
  return `${clockOf(parts)} ${parts.timeZoneName}`;
}

/**
 * Whether two zones show the same date and clock at this instant. Two names of one zone
 * (`Asia/Calcutta`, `Asia/Kolkata`) do, and so do two zones that share an offset on that day.
 */
export function showSameClock(instant: Instant, zone: string, otherZone: string): boolean {
  const here = partsOf(instant, zone);
  const there = partsOf(instant, otherZone);
  return dateOf(here) === dateOf(there) && clockOf(here) === clockOf(there);
}

/**
 * The instant in the auction's zone, to show beside the viewer's time ("auction time"), or null
 * when the viewer's clock already shows the same.
 */
export function formatAuctionTime(
  instant: Instant,
  viewerZone: string,
  auctionZone: string,
): string | null {
  if (showSameClock(instant, viewerZone, auctionZone)) return null;
  return formatDateTime(instant, auctionZone);
}

/**
 * How far the server's clock is ahead of this device's, in milliseconds. Every end is counted
 * down against the device's time plus this, never against the device's clock alone.
 *
 * @param serverTime the `serverTime` of an answer
 * @param receivedAt the device's time when that answer arrived
 */
export function serverClockOffset(serverTime: Instant, receivedAt: number = Date.now()): number {
  return new Date(serverTime).getTime() - receivedAt;
}
