/**
 * The auctioneers of an auction as the Basics screen holds them: who is named, how each is
 * shown, what is searched for, and what is sent (usernames only).
 */
import type { Auction, Auctioneer } from '@oxneer/api';

import { nameOfAuctioneer } from '../auction-display';

/** An auction names at least one and at most this many auctioneers. */
export const MAX_AUCTIONEERS = 10;
/** The backend takes at most this many phrases, each of at most this many characters. */
const MAX_PHRASES = 5;
const MAX_PHRASE_LENGTH = 100;

/** How many of those who can be named the search lists at once: the rest is found by typing. */
const CANDIDATES_SHOWN = 20;

/**
 * The candidates the search lists: by name, the first few of them. The backend answers every
 * user who can be named at once and in no stated order (BF-20-08).
 */
export function candidatesToShow(candidates: readonly Auctioneer[]): {
  shown: Auctioneer[];
  total: number;
} {
  const byName = [...candidates].sort((one, other) =>
    nameOfAuctioneer(one).localeCompare(nameOfAuctioneer(other)),
  );
  return { shown: byName.slice(0, CANDIDATES_SHOWN), total: candidates.length };
}

/** "Kiran Shah (kiran.shah)", or the username alone when the account has no name. */
export function auctioneerLabel(person: Pick<Auctioneer, 'firstName' | 'lastName' | 'username'>) {
  const name = nameOfAuctioneer(person);
  return name === person.username ? person.username : `${name} (${person.username})`;
}

/** Why a named person gets no email any more, or null when they do. */
export function notEmailedBecause(person: Pick<Auctioneer, 'enabled' | 'deleted'>): string | null {
  if (person.deleted) return 'deleted, no longer emailed';
  if (!person.enabled) return 'disabled, no longer emailed';
  return null;
}

/** The usernames a request sends. The backend keeps them sorted, so they are compared sorted. */
export function usernamesOf(auctioneers: readonly Pick<Auctioneer, 'username'>[]): string[] {
  return auctioneers.map((person) => person.username).sort();
}

/**
 * The people an auction names, as its accounts read now. A caller who may see none of them is
 * answered the usernames only: each is then shown by its username.
 */
export function auctioneersOf(auction: Pick<Auction, 'auctioneers' | 'settings'>): Auctioneer[] {
  if (auction.auctioneers) return [...auction.auctioneers];
  return (auction.settings?.auctioneers ?? []).map((username) => ({
    username,
    firstName: '',
    lastName: '',
    emailId: '',
    enabled: true,
    deleted: false,
  }));
}

/**
 * What is typed into the search, as the phrases the backend takes: every word is a phrase, and
 * each must be found in the username, email, mobile number, first or last name.
 */
export function candidatePhrasesOf(typed: string): string[] {
  return typed
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_PHRASES)
    .map((phrase) => phrase.slice(0, MAX_PHRASE_LENGTH));
}

/**
 * Why the named people can't be saved, or null when they can. `saved` are those the auction
 * names already: left as they are they are not sent, so someone deleted or disabled since may
 * stay until the list is changed. A changed list is checked whole by the backend.
 */
export function auctioneersProblem(
  auctioneers: readonly Auctioneer[],
  saved?: readonly Auctioneer[],
): string | null {
  if (auctioneers.length === 0) {
    return 'Name at least one auctioneer: someone has to be told when this auction needs a decision.';
  }
  if (auctioneers.length > MAX_AUCTIONEERS) {
    return `An auction names at most ${MAX_AUCTIONEERS} auctioneers.`;
  }
  const unchanged =
    saved !== undefined && usernamesOf(saved).join('\n') === usernamesOf(auctioneers).join('\n');
  if (unchanged) return null;

  const cannotBeNamed = auctioneers.find((person) => notEmailedBecause(person));
  if (!cannotBeNamed) return null;
  const why = cannotBeNamed.deleted ? 'the account was deleted' : 'the account is disabled';
  return `Remove ${auctioneerLabel(cannotBeNamed)}: ${why} and can't be named.`;
}
