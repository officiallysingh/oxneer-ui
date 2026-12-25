/**
 * Setup screen 4, Participation: everything before the auction (setup.md, "Screen 4:
 * Participation"). The first save posts the phase whole: its policies, its steps and when
 * participants are reminded. Afterwards a policy and a step are each changed on their own
 * (`policies.ts`, the workflow calls), and the reminder leads here.
 */
import type { Api } from '../client';
import type { Auction, Schemas } from '../types';
import { written, type Written } from '../versioned';

/** The phase as its first save sends it. Every part may be left out. */
export type PreAuctionRulesInput = Schemas['PreAuctionRulesCreationRQ'];

/** What the phase holds of its own after the first save: the reminder leads. */
export type PreAuctionRulesChange = Schemas['PreAuctionRulesUpdationRQ'];

/** A step of the phase as it is sent. No `order` is read: each kind has its place. */
export type PreAuctionStepInput = NonNullable<PreAuctionRulesInput['steps']>[number];
export type TermsStepInput = Schemas['TnCFormStepInput'];
export type BankDetailsStepInput = Schemas['BankDetailFormStepInput'];

/** A step of the auction's workflow as it reads back, whatever its kind. */
export type WorkflowStep = NonNullable<Auction['workflow']>[number];

/** How many participants must have qualified, checked at the start and, if asked, before it. */
export type MinimumParticipantsPolicy = Schemas['MinimumParticipantsRequirementPolicy'];
export type MinimumParticipantsPolicyInput = Schemas['MinimumParticipantsRequirementPolicyInput'];

/**
 * The first save of the phase. Takes no `If-Match`; answers the auction's new version. Once the
 * phase holds a policy, a step or a reminder lead, another answers 409
 * `pre-auction-rules-already-set`.
 */
export async function setPreAuctionRules(
  api: Api,
  auctionId: string,
  rules: PreAuctionRulesInput,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id: auctionId } },
    body: rules,
  });
  return written(answer);
}

/**
 * Replaces the reminder leads of the steps before the auction; an empty list turns the reminders
 * off. `ifMatch` is the auction's version. A body without `reminderLeads` answers 400
 * `empty-update-request`.
 */
export async function changePreAuctionRules(
  api: Api,
  auctionId: string,
  change: PreAuctionRulesChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}
