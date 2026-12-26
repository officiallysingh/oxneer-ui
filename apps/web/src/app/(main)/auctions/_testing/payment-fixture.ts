/** Payment steps and what is due for them, as the backend answered (recorded for `packages/api`). */
import fs from 'node:fs';
import path from 'node:path';

import type { Auction, OwnParticipant, OwnPaymentDue, OwnStepProgress, Step } from '@oxneer/api';

import { auctionWith, TERMS } from './auction-fixture';

const ANSWERS = path.join(
  __dirname,
  '../../../../../../..',
  'packages/api/src/auction-public/__tests__/answers',
);

function dueRecorded(file: string): OwnPaymentDue {
  const answer = JSON.parse(fs.readFileSync(path.join(ANSWERS, file), 'utf8')) as { body: unknown };
  return answer.body as OwnPaymentDue;
}

/** The step a payment-due answer is about: the backend sends it along. */
const stepOf = (due: OwnPaymentDue) => due.evaluation?.subject as Step;

/**
 * Paid online before the auction, ₹818: an EMD of ₹500 counted towards the price, a bid security
 * of 2% of the opening price, a participation fee of ₹100 and 18% GST on the fee.
 */
export const ONLINE_DUE = dueRecorded('payment-due-200-online.json');
export const ONLINE_STEP = stepOf(ONLINE_DUE);

/** Paid at the office before the auction: a deposit of ₹250. */
export const OFFLINE_DUE = dueRecorded('payment-due-200-offline.json');
export const OFFLINE_STEP = stepOf(OFFLINE_DUE);

/** The winner's payment after the auction: the whole winning price, ₹10,200, paid offline. */
export const WINNER_DUE = dueRecorded('payment-due-200-winner.json');
export const WINNER_STEP = stepOf(WINNER_DUE);

/**
 * The winner's payment of another auction, whose deposit of ₹500 counts towards the price of
 * ₹10,100: ₹9,600 is left to pay.
 */
export const CREDITED_DUE = dueRecorded('payment-due-200-credited.json');
export const CREDITED_STEP = stepOf(CREDITED_DUE);

export const ONLINE = ONLINE_STEP.id as string;
export const OFFLINE = OFFLINE_STEP.id as string;
export const WINNING = WINNER_STEP.id as string;

/** The auction of the fixture with its terms, the two payments before it and the winner's after it. */
export function auctionWithPayments(part: Record<string, unknown> = {}): Auction {
  const auction = auctionWith();
  const terms = auction.workflow!.find((step) => step.id === TERMS)!;
  return auctionWith({ workflow: [terms, ONLINE_STEP, OFFLINE_STEP, WINNER_STEP], ...part });
}

/** The record with what a step's work left behind: a payment's reference, an amount paid online. */
export function withEvidence(
  record: OwnParticipant,
  stepId: string,
  evidence: NonNullable<OwnStepProgress['evidence']>,
): OwnParticipant {
  return {
    ...record,
    stepProgress: (record.stepProgress ?? []).map((progress) =>
      progress.stepId === stepId ? { ...progress, evidence } : progress,
    ),
  };
}
