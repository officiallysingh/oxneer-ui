/**
 * A private auction and its invitations, made through the API (plans/ui, T30-07): what the
 * journeys of the people who run an auction (track 30) and of the person invited (T40-05) begin
 * with. The other seeds make public auctions only, which nobody is invited to with a code.
 */
import {
  getAuction,
  getParticipant,
  inviteParticipant,
  publishAuction,
  updateAuction,
} from '@oxneer/api';

import type { ApiSession } from '../session';
import type { SeededAuction } from './auctions';
import type { Seed } from './index';
import { seedParticipant, type SeededUser } from './users';

export interface SeededInvitation {
  /** The participant record the invitation made: the id every call on that person takes. */
  participantId: string;
  /** The six digits of the invitee's email, which the auctioneer reads too. */
  code: string;
}

export interface PrivateAuctionWithInvitation {
  /** PUBLISHED, by invitation, with the terms as its one step; it starts in an hour. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  /** A registered user who was invited and has not answered: neither accepted nor declined. */
  invitee: SeededUser;
  invitation: SeededInvitation;
}

/**
 * A new PUBLISHED auction by invitation, run by the seed's auctioneer. Nobody is invited yet and
 * nobody can join it on their own.
 */
export async function seedPrivateAuction(seed: Seed): Promise<SeededAuction> {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seed.auction('SCHEDULED')]);
  const { api } = auctioneer.session;

  // Who can join is part of the setup: it is changed before publishing freezes it.
  const { etag } = await getAuction(api, auction.id, []);
  await updateAuction(api, auction.id, { accessibility: 'PRIVATE' }, etag);
  await publishAuction(api, auction.id, { type: 'AT_START' });

  return { ...auction, status: 'PUBLISHED' };
}

/**
 * Invites a person, by the username of a user or by an email, and answers the invitation as the
 * auctioneer reads it. The same person again is sent the invitation anew, whenever it was sent last.
 */
export async function seedInvitation(
  auctioneer: ApiSession,
  auctionId: string,
  loginName: string,
): Promise<SeededInvitation> {
  const { id: participantId } = await inviteParticipant(auctioneer.api, auctionId, {
    loginName,
    forceReInvite: true,
  });
  if (!participantId) throw new Error(`The invitation of ${loginName} answered no participant.`);

  const participant = await getParticipant(auctioneer.api, auctionId, participantId);
  const code = participant.invitation?.code;
  if (!code) throw new Error(`The invitation of ${loginName} has no code: is the auction private?`);
  return { participantId, code };
}

/** A new invitee: a registered user nobody has invited yet. */
export function seedInvitee(firstName = 'Indu'): Promise<SeededUser> {
  return seedParticipant({ namePrefix: 'e2e_invitee', firstName, lastName: 'Invitee' });
}

/** A new private auction with one invitation sent, to a new registered user who has not answered. */
export async function seedPrivateAuctionWithInvitation(
  seed: Seed,
): Promise<PrivateAuctionWithInvitation> {
  const [auctioneer, auction, invitee] = await Promise.all([
    seed.auctioneer(),
    seedPrivateAuction(seed),
    seedInvitee(),
  ]);
  const invitation = await seedInvitation(auctioneer.session, auction.id, invitee.username);
  return { auction, auctioneer, invitee, invitation };
}
