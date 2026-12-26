/** An auction and a participant's record for the tests of the auction page's components. */
import type { Auction, OwnInvitationStatus, OwnParticipant, OwnStepState } from '@oxneer/api';

export const NOW = Date.parse('2026-12-20T10:00:00+05:30');
const HOUR = 60 * 60_000;
export const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

export const TERMS = 'step-terms';
export const DEPOSIT = 'step-deposit';
export const PRICE = 'step-price';

const step = (id: string, name: string, type: string, phase: string, order: number) => ({
  id,
  name,
  order,
  mandatory: true,
  type: { [type]: type },
  phase: { [phase]: phase },
});

/** A published forward auction in rupees that starts in two hours; `part` changes what a test is about. */
export function auctionWith(part: Record<string, unknown> = {}): Auction {
  return {
    id: 'a1',
    title: 'Vintage watch',
    description: 'A watch from 1962',
    status: { type: { PUBLISHED: 'Published' } },
    direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
    accessibility: { PUBLIC: 'Public - Any registered user can view and participate' },
    settings: { currency: 'INR', timeZone: 'Asia/Kolkata' },
    categories: [{ id: 'c1', name: 'Watches' }],
    subCategories: [{ id: 's1', name: 'Vintage' }],
    protocol: {
      mechanism: { OPEN: 'Open offers, each beating the standing price' },
      participantVisibility: { ALIAS: 'Alias and avatar only' },
      offerVisibility: { RANK: 'Each participant sees their own rank' },
    },
    unit: { type: { SINGLE_UNIT: 'Single Item (Atomic)' }, openingPrice: 10000 },
    schedule: { startTime: at(2), endTime: at(3) },
    closesAt: at(3),
    entryClosesAt: at(2),
    workflow: [
      step(TERMS, 'Terms and Conditions', 'TNC_FORM_STEP', 'PRE_AUCTION', 1),
      step(DEPOSIT, 'Security deposit', 'PRE_AUCTION_PAYMENT_STEP', 'PRE_AUCTION', 2),
      step(PRICE, 'Winning amount', 'POST_AUCTION_PAYMENT_STEP', 'POST_AUCTION', 1),
    ],
    ...part,
  } as unknown as Auction;
}

export function recordWith(
  invitation: OwnInvitationStatus,
  steps: Record<string, OwnStepState> = {},
  rejectionReasons: Record<string, string> = {},
): OwnParticipant {
  return {
    id: 'p1',
    invitation: { status: { [invitation]: invitation } },
    stepProgress: Object.entries(steps).map(([stepId, state]) => ({
      stepId,
      state: { [state]: state },
      rejectionReason: rejectionReasons[stepId] ?? null,
      history: [],
    })),
  } as unknown as OwnParticipant;
}
