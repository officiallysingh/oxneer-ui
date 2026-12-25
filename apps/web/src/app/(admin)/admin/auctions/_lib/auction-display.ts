import {
  labelOf,
  nameOf,
  type Auction,
  type AuctionAttention,
  type AuctionStatusName,
  type Labelled,
} from '@oxneer/api';

import { formatDate, formatTimeOfDay } from '@/lib/format';

/**
 * The backend's label of an access and of a direction is a sentence ("Public - Any registered
 * user can view and participate"): right for a choice, too long for a tag in a row. The tag
 * shows one word, and the sentence is its tooltip.
 */
const SHORT_WORDS: Record<string, string> = {
  PUBLIC: 'Public',
  PRIVATE: 'Private',
  FORWARD: 'Forward',
  REVERSE: 'Reverse',
};

/** One word for an access or a direction; the backend's label for a value not known here. */
export function shortWordOf(value: Labelled<string>): string {
  return SHORT_WORDS[nameOf(value)] ?? labelOf(value);
}

export function auctionTitle(auction: { title?: string | null }): string {
  return auction.title?.trim() || 'Untitled auction';
}

/** What names an auctioneer, of all an auction says about one. */
type NamedAuctioneer = Partial<
  Pick<NonNullable<Auction['auctioneers']>[number], 'firstName' | 'lastName' | 'username'>
>;

/** "Kiran Shah", or the username of an account without a name. */
export function nameOfAuctioneer(auctioneer: NamedAuctioneer): string {
  const fullName = [auctioneer.firstName, auctioneer.lastName].filter(Boolean).join(' ').trim();
  return fullName || (auctioneer.username ?? '');
}

/** The auctioneers of an auction by their names ("Kiran Shah"); the username of one without a name. */
export function auctioneerNamesOf(auction: {
  auctioneers?: readonly NamedAuctioneer[] | null;
}): string[] {
  return (auction.auctioneers ?? []).map(nameOfAuctioneer).filter(Boolean);
}

/**
 * Since when the auction has its status, short enough for a row: the time of day for a change of
 * today ("9:03 AM IST"), the date for an earlier one ("14 Nov 2026"). Null when the backend
 * names no time.
 */
export function statusSinceOf(
  changedAt: string | null | undefined,
  timeZone: string,
  now: number = Date.now(),
): string | null {
  if (!changedAt) return null;
  const day = formatDate(changedAt, timeZone);
  const isToday = day === formatDate(new Date(now).toISOString(), timeZone);
  return isToday ? formatTimeOfDay(changedAt, timeZone) : day;
}

/** What the platform says waits on each auction, by the auction's id. */
export type AttentionByAuction = ReadonlyMap<string, AuctionAttention>;

export function attentionByAuction(entries: readonly AuctionAttention[]): AttentionByAuction {
  const byAuction = new Map<string, AuctionAttention>();
  for (const entry of entries) {
    // The longest overdue comes first: it is the one a row names.
    if (entry.auctionId && !byAuction.has(entry.auctionId)) byAuction.set(entry.auctionId, entry);
  }
  return byAuction;
}

const WAITS_FOR_YOUR_DECISION = 'Waits for your decision';

/**
 * The mark of a row something waits on: the platform's own reason where it names one ("Start
 * overdue", "Waits for your decision"). A closed auction always waits for the decision on its
 * award, also before anything is overdue. Null for a row nothing waits on.
 */
export function waitingMarkOf(
  auction: { id: string },
  status: AuctionStatusName,
  attention: AttentionByAuction,
): string | null {
  const reason = attention.get(auction.id)?.reason;
  if (reason) return labelOf(reason);
  return status === 'CLOSED' ? WAITS_FOR_YOUR_DECISION : null;
}

const MINUTE = 60_000;

/**
 * How many whole minutes after its scheduled start the auction really started, or null when it
 * started on time. A start the server ran late moves the whole auction, so the row says it.
 */
export function minutesLateOf(
  scheduledStart: string | null | undefined,
  startedAt: string | null | undefined,
): number | null {
  if (!scheduledStart || !startedAt) return null;
  const minutes = Math.floor((Date.parse(startedAt) - Date.parse(scheduledStart)) / MINUTE);
  return minutes >= 1 ? minutes : null;
}

/** "3 minutes late" */
export function lateLabel(minutes: number): string {
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} late`;
}

/** "1 extension", "2 extensions": how often an offer moved the close later. Null for none. */
export function extensionsLabel(extensions: number | null | undefined): string | null {
  if (!extensions || extensions < 1) return null;
  return `${extensions} ${extensions === 1 ? 'extension' : 'extensions'}`;
}

export interface LivePrice {
  /** What the price is: the one the next offer is measured from, or the one a clock shows. */
  kind: 'Standing' | 'Clock';
  amount: number;
}

/** The price a running round stands at. A sealed round has none. */
export function livePriceOf(round: Auction['round']): LivePrice | null {
  if (typeof round?.clock?.price === 'number') return { kind: 'Clock', amount: round.clock.price };
  if (typeof round?.standingPrice === 'number') {
    return { kind: 'Standing', amount: round.standingPrice };
  }
  return null;
}
