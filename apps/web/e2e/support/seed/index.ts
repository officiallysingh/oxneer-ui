/**
 * The seed: what a test needs to be there before it starts, made through the API of the real
 * backend. `seed` in a spec is one of these for each worker, so each worker has users of its own
 * (a second sign-in of a user ends the first).
 */
import type { ApiSession } from '../session';
import {
  SEEDABLE_STATUSES,
  seedAuction,
  seedAuctionAboutToRun,
  type SeedableStatus,
  type SeededAuction,
  type SeedTimes,
} from './auctions';
import { seedListing, type SeededListing } from './listings';
import { AUCTIONS_ADMIN_ROLE, seedParticipant, seedStaffUser, type SeededUser } from './users';

export { SEEDABLE_STATUSES } from './auctions';
export type { SeedableStatus, SeededAuction, SeedTimes } from './auctions';
export type { SeededListing } from './listings';
export type { SeededUser } from './users';

export interface Seed {
  /** The auctioneer of this seed: a staff user with the role `auctions.admin`. Made on first use. */
  auctioneer(): Promise<SeededUser>;
  /** The two participants of this seed. Made on first use. */
  participants(): Promise<[SeededUser, SeededUser]>;
  /** A new listing on every call: an auction takes a listing no other auction has. */
  listing(label?: string): Promise<SeededListing>;
  /**
   * A new auction in that status, run by this seed's auctioneer and joined by its participants.
   * For a test that changes the auction. About a second up to PUBLISHED and CANCELLED, ten for
   * LIVE, half a minute for the others.
   */
  auction(status: SeedableStatus, times?: SeedTimes): Promise<SeededAuction>;
  /**
   * A new PUBLISHED auction that starts in twelve seconds and fails fifteen seconds later, with no
   * offer made. For a test that watches a screen follow the status. It answers at once.
   */
  auctionAboutToRun(): Promise<SeededAuction>;
  /**
   * One auction of each of the ten statuses, made at once and once for this seed (half a minute
   * together). For tests that only read: a test must not change one of these.
   */
  auctionsToRead(): Promise<Record<SeedableStatus, SeededAuction>>;
}

/** The names of a seed's users start with these words, so a person sees where a user came from. */
export interface SeedNames {
  auctioneer: string;
  participant: string;
}

const NAMES_IN_TESTS: SeedNames = { auctioneer: 'e2e_auctioneer', participant: 'e2e_bidder' };

export function createSeed(
  seededAdministrator: ApiSession,
  names: SeedNames = NAMES_IN_TESTS,
): Seed {
  let auctioneer: Promise<SeededUser> | undefined;
  let participants: Promise<[SeededUser, SeededUser]> | undefined;
  let auctionsToRead: Promise<Record<SeedableStatus, SeededAuction>> | undefined;

  const newParticipant = (firstName: string) =>
    seedParticipant({ namePrefix: names.participant, firstName, lastName: 'Bidder' });

  const cast = async () => ({
    seededAdministrator,
    auctioneer: await seed.auctioneer(),
    participants: await seed.participants(),
  });

  const seed: Seed = {
    auctioneer() {
      auctioneer ??= seedStaffUser(seededAdministrator, {
        namePrefix: names.auctioneer,
        firstName: 'Asha',
        lastName: 'Auctioneer',
        role: AUCTIONS_ADMIN_ROLE,
      });
      return auctioneer;
    },

    participants() {
      participants ??= Promise.all([newParticipant('Bela'), newParticipant('Chetan')]);
      return participants;
    },

    listing(label) {
      return seedListing(seededAdministrator, label);
    },

    async auction(status, times) {
      return seedAuction(await cast(), status, times);
    },

    async auctionAboutToRun() {
      return seedAuctionAboutToRun(await cast());
    },

    auctionsToRead() {
      auctionsToRead ??= oneOfEach((status) => seed.auction(status));
      return auctionsToRead;
    },
  };
  return seed;
}

/** One auction of each status, all made at the same time. */
export async function oneOfEach(
  make: (status: SeedableStatus) => Promise<SeededAuction>,
): Promise<Record<SeedableStatus, SeededAuction>> {
  const auctions = await Promise.all(SEEDABLE_STATUSES.map(make));
  return Object.fromEntries(auctions.map((auction) => [auction.status, auction])) as Record<
    SeedableStatus,
    SeededAuction
  >;
}
