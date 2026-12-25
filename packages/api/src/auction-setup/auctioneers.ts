/**
 * The auctioneers of an auction: the users emailed when something in it waits for a decision.
 * An auction names 1 to 10 of them by username (`settings.auctioneers`); being named gives no
 * right (setup.md, "The auctioneers").
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

/**
 * A user as an auction names them, read from the account as it is now: `enabled: false` since
 * they were disabled, `deleted: true` since the account was deleted (neither is emailed).
 */
export type Auctioneer = Schemas['UserSummary'];

/** The backend takes at most this many phrases, each of at most this many characters. */
export const MAX_CANDIDATE_PHRASES = 5;
export const MAX_CANDIDATE_PHRASE_LENGTH = 100;

/**
 * The users who can be named as auctioneers: enabled, and allowed to answer steps, refund or
 * decide an award. Every phrase must be found in the username, email, mobile number, first or
 * last name; with none, all of them are answered. Never the superadmin, never a participant.
 */
export async function listAuctioneerCandidates(
  api: Api,
  phrases: string[] = [],
): Promise<Auctioneer[]> {
  const answer = await api.GET('/api/v1/auctions/auctioneer-candidates', {
    params: { query: phrases.length > 0 ? { phrases } : {} },
  });
  return dataOf(answer);
}
