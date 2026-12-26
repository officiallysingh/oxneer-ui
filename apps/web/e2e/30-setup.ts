/**
 * Auctions whose offers are not made the seed's way (open bids): a sealed and a clock auction,
 * set up through the API as the wizard would, for the journeys of track 30 that read a setup.
 */
import { getAuction, setOfferRules, type OfferRulesInput } from '@oxneer/api';

import type { Seed, SeededAuction } from './support/seed';

const SEEN_BY_NOBODY = { participantVisibility: 'HIDDEN', offerVisibility: 'RANK' } as const;

const SEALED_RULES: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', ...SEEN_BY_NOBODY },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};

/** A clock that falls by 500 every ten minutes and holds at 5,000 until the scheduled end. */
const CLOCK_RULES: OfferRulesInput = {
  protocol: {
    mechanism: 'CLOCKED',
    format: 'FIRST_ACCEPTANCE',
    onThreshold: 'HOLD',
    ...SEEN_BY_NOBODY,
  },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Clock',
    policies: [
      {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 1',
        order: 1,
        basis: 'AMOUNT_BASED',
        duration: 'PT10M',
        windowDuration: 'PT0S',
        value: 500,
        thresholdPrice: 5000,
      },
    ],
  },
};

async function draftWithRules(seed: Seed, rules: OfferRulesInput): Promise<SeededAuction> {
  const { api } = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const { etag } = await getAuction(api, draft.id, []);
  if (!etag) throw new Error(`The auction ${draft.id} was read without its version.`);

  await setOfferRules(api, draft.id, rules, etag);
  return draft;
}

/** A draft that takes one sealed offer per person. It has no dates and no rule for a tie yet. */
export function sealedDraft(seed: Seed): Promise<SeededAuction> {
  return draftWithRules(seed, SEALED_RULES);
}

/** A draft whose price falls on a clock until the first person accepts it. It has no dates yet. */
export function clockDraft(seed: Seed): Promise<SeededAuction> {
  return draftWithRules(seed, CLOCK_RULES);
}
