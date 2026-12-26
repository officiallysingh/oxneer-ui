/**
 * What an auction is to the signed-in person, read from `myInvitation` of the visible views. The
 * backend sends it only while the invitation stands; for a visitor, and for someone who has
 * nothing to do with the auction, there is none.
 */
import { nameOf, type Auction } from '@oxneer/api';

export type OwnInvitationState =
  /** Invited to a private auction and not answered yet. `acceptBy` is when the invitation expires. */
  | { kind: 'INVITED'; acceptBy: string | null }
  /** Told about a public auction and not joined. `joinBefore` is when the entry closes. */
  | { kind: 'ANNOUNCED'; joinBefore: string | null }
  /** Takes part in a public auction. */
  | { kind: 'JOINED' }
  /** Accepted the invitation to a private auction. */
  | { kind: 'ACCEPTED' };

type AuctionWithOwnInvitation = Pick<Auction, 'myInvitation' | 'entryClosesAt'>;

/**
 * The person's own state in the auction, or null when they have none that stands. An invitation
 * that was declined, expired, cancelled or revoked is not sent on the list; should one come, it
 * is no state to show on a card.
 */
export function ownInvitationStateOf(auction: AuctionWithOwnInvitation): OwnInvitationState | null {
  const invitation = auction.myInvitation;
  if (!invitation?.status) return null;

  switch (nameOf(invitation.status)) {
    case 'INVITED':
      return { kind: 'INVITED', acceptBy: invitation.expiresAt ?? null };
    case 'ANNOUNCED':
      return { kind: 'ANNOUNCED', joinBefore: auction.entryClosesAt ?? null };
    case 'NA':
      return { kind: 'JOINED' };
    case 'ACCEPTED':
      return { kind: 'ACCEPTED' };
    default:
      return null;
  }
}

/** Whether the person takes part: joined a public auction, or accepted a private one's invitation. */
export function takesPart(state: OwnInvitationState | null): boolean {
  return state?.kind === 'JOINED' || state?.kind === 'ACCEPTED';
}
