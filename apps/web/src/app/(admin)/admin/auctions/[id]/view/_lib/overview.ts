/**
 * What the overview of an auction says (ui-status C.3; auctioneer.md, "The auction page", "The
 * auctioneers and their emails"): the close and what moved it, until when people can enter, the
 * round from the start on, what the status carries, and whether anybody is still emailed.
 */
import { labelOf, nameOf, type Auction, type Step } from '@oxneer/api';

import { causeInWords, statusDetailsOf } from '@/lib/auction/status';

import { notEmailedBecause } from '../../../_lib/wizard/auctioneers';

function isSameInstant(one: string, other: string): boolean {
  return Date.parse(one) === Date.parse(other);
}

/** How often something happened, as a person says it: "once", "twice", "3 times". */
export function timesInWords(count: number): string {
  if (count === 1) return 'once';
  if (count === 2) return 'twice';
  return `${count} times`;
}

/** A phrase as the beginning of a line: "disabled, no longer emailed" → "Disabled, …". */
export function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ── The close ────────────────────────────────────────────────────────────────

export interface CloseFacts {
  /** The end as it was scheduled. Null before the auction has a schedule. */
  scheduled: string | null;
  /** The close as it stands now: an open auction's late offers move it. */
  current: string | null;
  /**
   * Why the current close is not the scheduled end, or null where it is: late offers moved it,
   * the whole run moved with a late start, a clock round closes by its clock, or (`other`) for a
   * reason this screen does not know and so does not name.
   */
  movedBy: 'late-offers' | 'late-start' | 'clock' | 'other' | null;
  /** How often late offers have moved the close. */
  extensions: number;
  /** The latest the close can be moved to, where the soft close has a limit. */
  latestPossible: string | null;
}

const CLOCK_ROUNDS: readonly RoundType[] = ['FIRST_ACCEPTANCE_ROUND', 'LAST_REMAINING_ROUND'];

function startedLate(auction: Pick<Auction, 'schedule' | 'round'>): boolean {
  const opensAt = auction.round?.opensAt;
  const scheduledStart = auction.schedule?.startTime;
  return Boolean(opensAt && scheduledStart && !isSameInstant(opensAt, scheduledStart));
}

/** A clock round's close is the acceptance or the end of a response time, and it counts no extensions. */
function whatMovedTheClose(auction: Pick<Auction, 'schedule' | 'round'>): CloseFacts['movedBy'] {
  const { round } = auction;
  if ((round?.extensions ?? 0) > 0) return 'late-offers';
  if (round?.type && CLOCK_ROUNDS.includes(round.type)) return 'clock';
  return startedLate(auction) ? 'late-start' : 'other';
}

export function closeOf(
  auction: Pick<Auction, 'schedule' | 'closesAt' | 'latestPossibleClose' | 'round'>,
): CloseFacts {
  const scheduled = auction.schedule?.endTime ?? null;
  const current = auction.closesAt ?? scheduled;
  const isMoved = scheduled !== null && current !== null && !isSameInstant(scheduled, current);

  return {
    scheduled,
    current,
    movedBy: isMoved ? whatMovedTheClose(auction) : null,
    extensions: auction.round?.extensions ?? 0,
    latestPossible: auction.latestPossibleClose ?? null,
  };
}

// ── The entry ────────────────────────────────────────────────────────────────

export interface EntryFacts {
  /** Until when people can enter: join, accept an invitation, complete the steps before. */
  closesAt: string | null;
  /** The rule chosen at publishing, in the backend's words. Null where none was asked for. */
  rule: string | null;
}

export function entryOf(auction: Pick<Auction, 'entryClosesAt' | 'settings'>): EntryFacts {
  const rule = auction.settings?.entryClose?.type;
  return { closesAt: auction.entryClosesAt ?? null, rule: rule ? labelOf(rule) : null };
}

// ── The round ────────────────────────────────────────────────────────────────

type Round = NonNullable<Auction['round']>;
type RoundType = NonNullable<Round['type']>;
type RoundStateName = 'ACTIVE' | 'CLEARED' | 'VOID';

const ROUND_KIND: Record<RoundType, string> = {
  OPEN_ROUND: 'Open offers',
  SEALED_ROUND: 'Sealed offers',
  FIRST_ACCEPTANCE_ROUND: 'Clock, first acceptance',
  LAST_REMAINING_ROUND: 'Clock, last remaining',
};

/** "Active" says little on a screen about offers; the two endings are the backend's own words. */
const ROUND_STATE: Record<RoundStateName, { label: string | null; tone: RoundState['tone'] }> = {
  ACTIVE: { label: 'Taking offers', tone: 'success' },
  CLEARED: { label: null, tone: 'muted' },
  VOID: { label: null, tone: 'destructive' },
};

export interface RoundState {
  name: RoundStateName;
  label: string;
  tone: 'success' | 'muted' | 'destructive';
}

export interface RoundClock {
  price: number | null;
  /** How often the clock has moved the price. */
  tick: number | null;
  /** Null once nothing moves the price any more. */
  nextPrice: number | null;
  nextChangeAt: string | null;
}

export interface RoundFacts {
  kind: string | null;
  state: RoundState | null;
  /** When the auction really started. */
  opensAt: string | null;
  /** The start ran later than scheduled; the whole run moved with it. */
  startedLate: boolean;
  closesAt: string | null;
  extensions: number;
  standingPrice: number | null;
  /** Only a clocked round has one. */
  clock: RoundClock | null;
}

function roundStateOf(round: Round): RoundState | null {
  if (!round.status) return null;
  const name = nameOf(round.status);
  const look = ROUND_STATE[name];
  return { name, label: look.label ?? labelOf(round.status), tone: look.tone };
}

function clockOf(round: Round): RoundClock | null {
  if (!round.clock) return null;
  const { price, tick, nextPrice, nextChangeAt } = round.clock;
  return {
    price: price ?? null,
    tick: tick ?? null,
    nextPrice: nextPrice ?? null,
    nextChangeAt: nextChangeAt ?? null,
  };
}

/** The round as the overview shows it. Null before the start: an auction has no round until then. */
export function roundFactsOf(auction: Pick<Auction, 'round' | 'schedule'>): RoundFacts | null {
  const { round } = auction;
  if (!round) return null;

  const opensAt = round.opensAt ?? null;
  return {
    kind: round.type ? ROUND_KIND[round.type] : null,
    state: roundStateOf(round),
    opensAt,
    startedLate: startedLate(auction),
    closesAt: round.closesAt ?? null,
    extensions: round.extensions ?? 0,
    standingPrice: round.standingPrice ?? null,
    clock: clockOf(round),
  };
}

// ── What the status carries ──────────────────────────────────────────────────

export interface StatusNote {
  tone: 'warning' | 'destructive' | 'muted';
  title: string;
  /** A sentence under the title. */
  text: string | null;
  /** The time the sentence speaks of ("by then"), shown beside the title. */
  dueAt: string | null;
  /** Words a person wrote, shown as theirs. */
  quote: { label: string; text: string } | null;
}

const NOTHING_MORE = { text: null, dueAt: null, quote: null };

function quoteOf(label: string, text: string | null): StatusNote['quote'] {
  return text ? { label, text } : null;
}

function missedStepSentence(stepId: string | null, steps: readonly Step[] | undefined): string {
  const step = steps?.find((candidate) => candidate.id === stepId);
  const what = step ? `“${step.name}”` : 'A step after the auction';
  return `${what} was not completed by its deadline, so the award was not fulfilled.`;
}

/**
 * What only this status says, beyond its name: why an auction was cancelled or failed, until
 * when an award can be decided and what happens then, which step the winner missed. Null for a
 * status that carries nothing. `steps` name the missed step, for a viewer who may read them.
 */
export function statusNoteOf(
  auction: Pick<Auction, 'status'>,
  steps?: readonly Step[],
): StatusNote | null {
  const details = statusDetailsOf(auction.status);

  switch (details.status) {
    case 'CANCELLED': {
      // Only an auctioneer writes a reason; the platform's own cancellations carry its sentence.
      const label =
        details.cause === 'MANUAL'
          ? 'The reason every participant was emailed'
          : 'What every participant was emailed';
      return {
        ...NOTHING_MORE,
        tone: 'destructive',
        title: causeInWords(details) ?? 'The auction was cancelled',
        quote: quoteOf(label, details.reason),
      };
    }
    case 'CLOSED':
      return {
        ...NOTHING_MORE,
        tone: 'warning',
        title: 'The award waits for a decision',
        text: lapseSentence(details.onLapse),
        dueAt: details.confirmationDueAt,
      };
    case 'FAILED': {
      const cause = causeInWords(details);
      return {
        ...NOTHING_MORE,
        tone: 'muted',
        title: cause ?? 'The auction ended without a winner',
        text: cause ? 'The auction ended without a winner.' : null,
        quote: quoteOf('The auctioneer’s reason', details.reason),
      };
    }
    case 'UNFULFILLED':
      return {
        ...NOTHING_MORE,
        tone: 'destructive',
        title: 'The winner missed a mandatory step',
        text: missedStepSentence(details.stepId, steps),
      };
    default:
      return null;
  }
}

function lapseSentence(onLapse: 'FAIL' | 'AWARD' | null): string | null {
  if (onLapse === 'FAIL') {
    return 'If nobody confirms or rejects it by then, the auction fails and nobody wins.';
  }
  if (onLapse === 'AWARD') {
    return 'If nobody confirms or rejects it by then, the award is confirmed by itself.';
  }
  return null;
}

// ── Who is emailed ───────────────────────────────────────────────────────────

/**
 * Whether anybody is emailed about the auction:
 * - `someone`: at least one named account is enabled and not deleted.
 * - `nobody-left`: every named account was disabled or deleted since.
 * - `nobody-named`: none is named (an auction still being set up).
 * - `unknown`: people are named, but the viewer may see none of their accounts.
 */
export type Emailing = 'someone' | 'nobody-left' | 'nobody-named' | 'unknown';

export function emailingOf(auction: Pick<Auction, 'auctioneers' | 'settings'>): Emailing {
  const accounts = auction.auctioneers ?? [];
  if (accounts.length === 0) {
    // The backend leaves the accounts out when the viewer may see none; the usernames stay.
    return (auction.settings?.auctioneers ?? []).length > 0 ? 'unknown' : 'nobody-named';
  }
  return accounts.some((person) => notEmailedBecause(person) === null) ? 'someone' : 'nobody-left';
}
