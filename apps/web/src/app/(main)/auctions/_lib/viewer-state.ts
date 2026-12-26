/**
 * What one auction is to the person who looks at it. The auction page, its panel and its steps
 * all ask this one function, so that no two of them decide differently.
 *
 * It reads three things: the auction as the backend shows it to this person, the person's own
 * record in it (none for a visitor and for someone who has nothing to do with the auction), and
 * who is signed in. A record alone does not mean that the person takes part: someone who was only
 * invited or told about the auction has one too. `invitation.status` decides.
 */
import { nameOf, type Auction, type OwnInvitationStatus, type OwnParticipant } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';

import { hasCompletedMandatorySteps } from './step-progress';

/** An invitation or a participation that is over, and how. */
export type EndedInvitation = 'REVOKED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED';

export type ViewerState =
  /** Nobody is signed in, and the auction can still be entered: "Sign in to join". */
  | { kind: 'VISITOR' }
  /**
   * Signed in, does not take part, and may join: a public auction that can still be entered.
   * `announced`: the auctioneer told them about it, so they read its steps already.
   */
  | { kind: 'CAN_JOIN'; announced: boolean }
  /** Invited to a private auction and not answered yet. `acceptBy` is when the invitation expires. */
  | { kind: 'INVITED'; acceptBy: string | null }
  /** Takes part, and a mandatory step before the auction is not completed yet. */
  | { kind: 'STEPS_OPEN' }
  /** Takes part and may make offers; the auction has not started. */
  | { kind: 'READY' }
  /** The auction runs, and the person may make offers. */
  | { kind: 'LIVE' }
  /**
   * The auction runs, its entry has closed, and the person may make no offers: they watch.
   * `closedAt` is when the entry closed.
   */
  /** Not signed in, the person may take part all the same: the panel then offers the sign-in. */
  | { kind: 'ENTRY_CLOSED'; closedAt: string | null; isSignedIn: boolean }
  /** The auction has closed, and its result waits for the auctioneer. */
  | { kind: 'RESULT_AWAITED' }
  /** The auction has ended, and the award went to this person. */
  | { kind: 'ENDED_AS_WINNER' }
  /** The auction has ended otherwise: without an award, or with one to somebody else. */
  | { kind: 'ENDED' }
  /** The person's invitation or participation is over. `reason` is the auctioneer's, for a revoke. */
  | { kind: 'OUT'; why: EndedInvitation; reason: string | null }
  /** Signed in with an account that may not take part in auctions (an administrator's). */
  | { kind: 'CANNOT_TAKE_PART' }
  /** Not published yet. The backend shows such an auction to nobody on this page. */
  | { kind: 'NOT_PUBLISHED' };

/** Who looks, as far as the state needs to know. */
export interface Viewer {
  isSignedIn: boolean;
  /** Whether the account holds the permission to take part in auctions. */
  mayTakePart: boolean;
}

type EnterableAuction = Pick<Auction, 'status' | 'entryClosesAt'>;

/**
 * Whether people can still enter the auction: join it, accept an invitation, work on the steps
 * before it. One rule for every such button: while it is published, and while it is live until
 * `entryClosesAt`. The backend checks every such call again and answers `auction-entry-closed`.
 */
export function canBeEntered(auction: EnterableAuction, now: number): boolean {
  const status = statusNameOf(auction.status);
  if (status === 'PUBLISHED') return true;
  if (status !== 'LIVE' || !auction.entryClosesAt) return false;
  return now <= Date.parse(auction.entryClosesAt);
}

/**
 * Until when a running auction can still be entered, where the auctioneer lets people enter after
 * the start: "You can still join until …". Nothing before the start, when no time presses yet,
 * and nothing once the entry has closed.
 */
export function lateEntryUntil(auction: EnterableAuction, now: number): string | null {
  if (statusNameOf(auction.status) !== 'LIVE') return null;
  return canBeEntered(auction, now) ? (auction.entryClosesAt ?? null) : null;
}

/**
 * How the person stands to the auction: the status of their record's invitation, else the one
 * the auction's own view names. The view leaves a revoked participation out, the record has it.
 */
export function invitationStatusOf(
  auction: Pick<Auction, 'myInvitation'>,
  record: OwnParticipant | null,
): OwnInvitationStatus | null {
  const status = record?.invitation?.status ?? auction.myInvitation?.status;
  return status ? nameOf(status) : null;
}

/** Joined a public auction (`NA`), or accepted the invitation to a private one. */
export function takesPartWith(status: OwnInvitationStatus | null): boolean {
  return status === 'NA' || status === 'ACCEPTED';
}

/**
 * Whether the person may make offers: they take part, and every mandatory step before the
 * auction is completed. The backend decides this anew with every offer.
 */
export function isEligible(
  auction: Pick<Auction, 'workflow' | 'myInvitation'>,
  record: OwnParticipant | null,
): boolean {
  if (!takesPartWith(invitationStatusOf(auction, record))) return false;
  return hasCompletedMandatorySteps(auction.workflow, record, 'PRE_AUCTION');
}

const ENDED_INVITATIONS: readonly OwnInvitationStatus[] = [
  'REVOKED',
  'DECLINED',
  'EXPIRED',
  'CANCELLED',
];

function isEndedInvitation(status: OwnInvitationStatus | null): status is EndedInvitation {
  return status !== null && ENDED_INVITATIONS.includes(status);
}

/** How an invitation or a participation ended. `reason` is the auctioneer's, for a revoke. */
export interface Ending {
  why: EndedInvitation;
  reason: string | null;
}

/** The comment of a record is the auctioneer's reason after a revoke; after a decline it is the person's own. */
function endingWith(why: EndedInvitation, record: OwnParticipant | null): Ending {
  const reason = why === 'REVOKED' ? (record?.invitation?.comments ?? null) : null;
  return { why, reason };
}

/**
 * How the person's invitation or participation ended, in their record's own word; null where it
 * does not say, and without a record. A record says the same however long ago it was read: an
 * invitation that is over does not stand again.
 */
export function statedEndingOf(record: OwnParticipant | null): Ending | null {
  const invitation = record?.invitation;
  if (!invitation) return null;

  const status = nameOf(invitation.status);
  return isEndedInvitation(status) ? endingWith(status, record) : null;
}

/**
 * How the person's invitation or participation ended, for a page whose auction is not shown any
 * more: a private auction is shown to nobody whose invitation is over, and this is what is left
 * to say then. It is for a record read after the auction went.
 *
 * An invitation still called `INVITED` has expired: an invited person is shown the auction as
 * long as the invitation stands, and the backend calls it `EXPIRED` only at its hourly
 * housekeeping. The backend's refusal says that the time has passed, so this device's clock,
 * which may be behind, is not asked.
 */
export function endingOf(record: OwnParticipant | null): Ending | null {
  const stated = statedEndingOf(record);
  if (stated) return stated;
  return record?.invitation && nameOf(record.invitation.status) === 'INVITED'
    ? endingWith('EXPIRED', record)
    : null;
}

/** What the person who does not take part (yet) can do about an auction that can be entered. */
function stateOfNewcomer(
  auction: Auction,
  status: OwnInvitationStatus | null,
  viewer: Viewer,
): ViewerState {
  if (!viewer.isSignedIn) return { kind: 'VISITOR' };
  if (status === 'INVITED') {
    return { kind: 'INVITED', acceptBy: auction.myInvitation?.expiresAt ?? null };
  }
  if (!viewer.mayTakePart) return { kind: 'CANNOT_TAKE_PART' };
  return { kind: 'CAN_JOIN', announced: status === 'ANNOUNCED' };
}

/**
 * The state of the person who looks at the auction. The auction's status decides first: the
 * backend moves it, the screen follows. `now` is asked one thing only, whether a live auction's
 * entry has closed.
 */
export function viewerStateOf(
  auction: Auction,
  record: OwnParticipant | null,
  viewer: Viewer,
  now: number,
): ViewerState {
  const auctionStatus = statusNameOf(auction.status);
  if (auctionStatus === 'DRAFT' || auctionStatus === 'SCHEDULED') return { kind: 'NOT_PUBLISHED' };
  if (auctionStatus === 'CLOSED') return { kind: 'RESULT_AWAITED' };
  if (auctionStatus !== 'PUBLISHED' && auctionStatus !== 'LIVE') {
    return { kind: auction.result?.won === true ? 'ENDED_AS_WINNER' : 'ENDED' };
  }

  const status = invitationStatusOf(auction, record);
  if (isEndedInvitation(status)) return { kind: 'OUT', ...endingWith(status, record) };

  const isLive = auctionStatus === 'LIVE';
  if (isEligible(auction, record)) return { kind: isLive ? 'LIVE' : 'READY' };
  if (!canBeEntered(auction, now)) {
    return {
      kind: 'ENTRY_CLOSED',
      closedAt: auction.entryClosesAt ?? null,
      isSignedIn: viewer.isSignedIn,
    };
  }
  if (takesPartWith(status)) return { kind: 'STEPS_OPEN' };
  return stateOfNewcomer(auction, status, viewer);
}
