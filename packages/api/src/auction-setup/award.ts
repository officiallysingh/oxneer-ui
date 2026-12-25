/**
 * Setup screen 5, Award: everything after the close (setup.md, "Screen 5: Award"). The first
 * save posts the phase whole: how a tie is broken, the award confirmation, the winner's steps,
 * when the winner is reminded and what a missed deadline does. Afterwards a policy and a step
 * are each changed on their own (`policies.ts`, the workflow calls), and the leads and the
 * missed-deadline choice here. The winner rule comes with the auction and is never sent.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';

/** What a missed deadline of a mandatory step does to an awarded auction. */
export type MissedDeadlineActionName = 'END_AUCTION' | 'AWAIT_DECISION';

type SentRules = Schemas['PostAuctionRulesCreationRQ'];
type SentChange = Schemas['PostAuctionRulesUpdationRQ'];

/** The phase as its first save sends it. Every part may be left out. */
export type PostAuctionRulesInput = Omit<SentRules, 'missedDeadlineAction'> & {
  missedDeadlineAction?: MissedDeadlineActionName;
};

/** What the phase holds of its own after the first save: the leads and the missed-deadline choice. */
export type PostAuctionRulesChange = Omit<SentChange, 'missedDeadlineAction'> & {
  missedDeadlineAction?: MissedDeadlineActionName;
};

/** A step of the phase as it is sent. No `order` is read: each kind has its place. */
export type PostAuctionStepInput = NonNullable<PostAuctionRulesInput['steps']>[number];
export type PostAuctionPaymentStepInput = Schemas['PostPaymentStepInput'];

/** How a tie is broken. Only where offers can tie: a sealed auction and a last remaining clock. */
export type TieBreakingPolicyInput =
  Schemas['EarliestOfferTieBreakingPolicyInput'] | Schemas['RandomTieBreakingPolicyInput'];
export type TieBreakingPolicyType = TieBreakingPolicyInput['type'];

/** The auctioneer confirms the award within a time of the close; what a lapse does is chosen. */
export type AwardConfirmationPolicy = Schemas['AwardConfirmationPolicy'];
export type AwardConfirmationPolicyInput = Schemas['AwardConfirmationPolicyInput'];
export type AwardLapseName = AwardConfirmationPolicyInput['onLapse'];

/** Who wins and at which price. Every auction has it from its creation; it is not deleted. */
export type WinnerDeterminationPolicy = Schemas['WinnerDeterminationPolicy'];

/**
 * The first save of the phase. Takes no `If-Match`; answers the auction's new version. Once the
 * phase holds a policy of its own (the reserve price and the winner rule don't count), a step or
 * a reminder lead, another answers 409 `post-auction-rules-already-set`.
 */
export async function setPostAuctionRules(
  api: Api,
  auctionId: string,
  rules: PostAuctionRulesInput,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: auctionId } },
    body: rules,
  });
  return written(answer);
}

/**
 * Replaces the reminder leads of the winner's steps (an empty list turns the reminders off)
 * and the missed-deadline choice; what is left out is kept. `ifMatch` is the auction's version.
 * An empty body answers 400 `empty-update-request`; the choice without a mandatory step 409
 * `missed-deadline-action-needs-mandatory-step`.
 */
export async function changePostAuctionRules(
  api: Api,
  auctionId: string,
  change: PostAuctionRulesChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}
