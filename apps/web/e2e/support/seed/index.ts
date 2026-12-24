/**
 * The seed: what a test needs to be there before it starts, made through the API of the real
 * backend. `seed` in a spec is one of these for each worker, so each worker has users of its own
 * (a second sign-in of a user ends the first).
 */
import type { ApiSession } from '../session';
import { seedListing, type SeededListing } from './listings';
import { AUCTIONS_ADMIN_ROLE, seedParticipant, seedStaffUser, type SeededUser } from './users';

export type { SeededListing } from './listings';
export type { SeededUser } from './users';

export interface Seed {
  /** The auctioneer of this seed: a staff user with the role `auctions.admin`. Made on first use. */
  auctioneer(): Promise<SeededUser>;
  /** The two participants of this seed. Made on first use. */
  participants(): Promise<[SeededUser, SeededUser]>;
  /** A new listing on every call: an auction takes a listing no other auction has. */
  listing(label?: string): Promise<SeededListing>;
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

  const newParticipant = (firstName: string) =>
    seedParticipant({ namePrefix: names.participant, firstName, lastName: 'Bidder' });

  return {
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
  };
}
