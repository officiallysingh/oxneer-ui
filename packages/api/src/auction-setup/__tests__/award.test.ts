/** The Award screen's calls: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { nameOf } from '../../wire';
import { ApiProblem } from '../../problem';
import {
  changePostAuctionRules,
  setPostAuctionRules,
  type AwardConfirmationPolicyInput,
  type PostAuctionRulesInput,
  type TieBreakingPolicyInput,
} from '../award';
import { getSetupSummary } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const RULES = `/api/v1/auctions/${ID}/post-auction-rules`;

const EARLIEST: TieBreakingPolicyInput = {
  type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
  name: 'Earliest offer wins a tie',
};
const CONFIRMATION: AwardConfirmationPolicyInput = {
  type: 'AWARD_CONFIRMATION_POLICY',
  name: 'Award confirmation',
  confirmWithin: 'PT24H',
  onLapse: 'FAIL',
};

const FIRST_SAVE: PostAuctionRulesInput = {
  policies: [EARLIEST, CONFIRMATION],
  steps: [
    {
      type: 'POST_AUCTION_PAYMENT_STEP',
      name: 'Winning amount',
      description: 'Pay the price.',
      mandatory: true,
      mode: 'OFFLINE',
      deadline: 'PT72H',
      heads: [
        {
          name: 'Winning amount',
          description: 'The price of the winning bid',
          type: 'PRICE',
          basis: 'PERCENTAGE_OF_PRICE',
          value: 60,
          refundTerms: { unfulfilment: 'REFUNDABLE' },
        },
      ],
    },
    {
      type: 'BANK_DETAIL_FORM_STEP',
      phase: 'POST_AUCTION',
      name: 'Bank details',
      mandatory: false,
    },
  ],
  reminderLeads: ['PT24H', 'PT2H'],
  missedDeadlineAction: 'AWAIT_DECISION',
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

const firstSaveRefused = (answer: string) =>
  refusalOf(setPostAuctionRules(setupClientAnswering(answer).api, ID, FIRST_SAVE));

describe('the first save of the phase after the auction', () => {
  test('posts policies, steps, leads and the missed-deadline choice together, without the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('post-auction-rules-post-201.json');

    const saved = await setPostAuctionRules(api, ID, FIRST_SAVE);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(RULES);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(FIRST_SAVE);
    expect(saved.etag).toBe('"2"');
  });

  test('reads back as policies beside the winner rule, steps in the platform’s order, leads and the choice', async () => {
    const { api } = setupClientAnswering('auction-with-post-auction-rules-200.json');

    const { data: auction } = await getAuction(api, ID);

    const clearing = (auction.policies ?? []).filter(
      (policy) => nameOf(policy.phase) === 'CLEARING',
    );
    expect(clearing.map((policy) => nameOf(policy.type))).toEqual([
      'EARLIEST_OFFER_TIE_BREAKING_POLICY',
      'WINNER_DETERMINATION_POLICY',
      'AWARD_CONFIRMATION_POLICY',
    ]);
    expect(clearing[1]).toEqual(
      expect.objectContaining({ pricing: { FIRST_PRICE: 'First price' } }),
    );
    expect(clearing[2]).toEqual(
      expect.objectContaining({
        id: ID,
        confirmWithin: 'PT24H',
        onLapse: { FAIL: 'The auction ends without an award' },
      }),
    );
    expect(auction.workflow?.map((step) => [nameOf(step.type), step.order])).toEqual([
      ['BANK_DETAIL_FORM_STEP', 1],
      ['POST_AUCTION_PAYMENT_STEP', 2],
    ]);
    expect(auction.workflow?.[1]).toEqual(
      expect.objectContaining({
        phase: { POST_AUCTION: 'Post Auction' },
        mandatory: true,
        deadline: 'PT72H',
        mode: { OFFLINE: 'Offline' },
      }),
    );
    expect(auction.settings?.reminderLeads).toEqual({
      preAuction: [],
      postAuction: ['PT24H', 'PT2H'],
    });
    expect(nameOf(auction.settings!.missedDeadlineAction!)).toBe('AWAIT_DECISION');
  });

  test('with shares of the price under the whole of it is said to be incomplete by the summary', async () => {
    const { api } = setupClientAnswering('setup-summary-post-auction-rules-200.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary.steps?.AWARD?.missing).toEqual([
      {
        code: 'setup.award.price.heads.incomplete',
        message:
          'The price heads of the post-auction payments make up 60% of the price: make them 100%, or remove them',
      },
    ]);
    expect(summary.steps?.AWARD?.points?.map((point) => point.text)).toEqual([
      'After a missed deadline of a mandatory step the auctioneer completes it for the winner or ends the auction unfulfilled',
      'The earliest bid wins a tie',
      'The highest bid wins and pays its own price',
      'The auctioneer confirms the award within 1 Day of the close; an undecided award ends the auction without a winner',
      'Give bank details (optional)',
      'Pay Winning amount 60% of the winning price, Buyer premium 2% of the winning price offline, within 3 Days of the award',
    ]);
  });

  test('is missing its tie rule where offers can tie', async () => {
    const { api } = setupClientAnswering('setup-summary-award-tie-breaking-required-200.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary.steps?.AWARD?.missing).toEqual([
      {
        code: 'setup.award.tie.breaking.required',
        message: 'Offers can tie in this auction: choose how a tie is broken',
      },
    ]);
  });

  test('with a mandatory step is accepted without the choice and the leads, which the summary then misses', async () => {
    const { api } = setupClientAnswering('setup-summary-award-no-choice-200.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary.steps?.AWARD?.missing?.map((missing) => missing.code)).toEqual([
      'setup.award.reminder.leads.required',
      'setup.award.missed.deadline.action.required',
    ]);
  });

  test('with a confirmation of no time is refused at the policy’s time', async () => {
    const refusal = await firstSaveRefused('post-auction-rules-post-400-confirm-within.json');

    expect(refusal.violations).toEqual([
      { field: 'policies[0].confirmWithin', message: 'must be longer than or equal to 1 milli' },
    ]);
  });

  test('with the missed-deadline choice and no mandatory step is refused at a property of its own', async () => {
    const refusal = await firstSaveRefused(
      'post-auction-rules-post-400-missed-deadline-action.json',
    );

    expect(refusal.violations).toEqual([
      {
        field: 'missedDeadlineActionWithMandatoryStep',
        message: 'What a missed deadline does is chosen only with a mandatory post-auction step',
      },
    ]);
  });

  test('with a mandatory step or a payment that has no deadline is refused at the step', async () => {
    const refusal = await firstSaveRefused('post-auction-rules-post-400-deadline.json');

    expect(refusal.violations).toEqual([
      {
        field: 'steps[0].postAuctionDeadlineGiven',
        message: 'After the auction a mandatory step and every payment need a deadline',
      },
    ]);
  });

  test('with a head answering for no award, or counted towards the price, is refused at the step', async () => {
    const refusal = await firstSaveRefused('post-auction-rules-post-400-payment-answers.json');

    expect(refusal.violations.map((violation) => violation.field)).toEqual([
      'steps[0].withoutNoAwardAnswers',
      'steps[0].withoutCredit',
    ]);
  });

  test('with a share of the price on an optional payment is refused at the step', async () => {
    const refusal = await firstSaveRefused('post-auction-rules-post-400-price-head-optional.json');

    expect(refusal.violations).toEqual([
      {
        field: 'steps[0].priceHeadsMandatory',
        message: 'Only a mandatory payment takes a PRICE head',
      },
    ]);
  });

  test('with a step that belongs before the auction is refused at the step', async () => {
    const refusal = await firstSaveRefused(
      'post-auction-rules-post-400-not-a-post-auction-step.json',
    );

    expect(refusal.violations).toEqual([
      { field: 'steps[0]', message: 'TnC Form Step is not a post auction workflow step' },
    ]);
  });

  test('with a lead given twice is refused at the leads', async () => {
    const refusal = await firstSaveRefused('post-auction-rules-post-400-lead-twice.json');

    expect(refusal.violations).toEqual([
      { field: 'reminderLeads', message: 'Each reminder lead is given once' },
    ]);
  });

  test.each([
    ['post-auction-rules-post-409-already-set.json', 'post-auction-rules-already-set'],
    [
      'post-auction-rules-post-409-price-heads-above-full-price.json',
      'price-heads-above-full-price',
    ],
    ['post-auction-rules-post-409-policy-not-for-mechanism.json', 'policy-not-for-mechanism'],
    ['post-auction-rules-post-409-tie-breaking-already-set.json', 'tie-breaking-already-set'],
    ['post-auction-rules-post-409-payment-head-forward-only.json', 'payment-head-forward-only'],
  ])('answered by %s is refused as %s, with a sentence to show', async (answer, code) => {
    const refusal = await firstSaveRefused(answer);

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe(code);
    expect(refusal.detail).not.toBe('');
  });
});

describe('a change of the phase’s own settings', () => {
  test('patches the leads and the choice with the auction’s version and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('post-auction-rules-patch-200.json');

    const saved = await changePostAuctionRules(
      api,
      ID,
      { reminderLeads: [], missedDeadlineAction: 'END_AUCTION' },
      '"2"',
    );

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(RULES);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({
      reminderLeads: [],
      missedDeadlineAction: 'END_AUCTION',
    });
    expect(saved.etag).toBe('"3"');
  });

  test('of nothing is refused', async () => {
    const { api } = setupClientAnswering('post-auction-rules-patch-400-empty.json');

    const refusal = await refusalOf(changePostAuctionRules(api, ID, {}, '"2"'));

    expect(refusal.code).toBe('empty-update-request');
  });

  test('of the choice without a mandatory step is refused', async () => {
    const { api } = setupClientAnswering('post-auction-rules-patch-409-needs-mandatory-step.json');

    const refusal = await refusalOf(
      changePostAuctionRules(api, ID, { missedDeadlineAction: 'END_AUCTION' }, '"2"'),
    );

    expect(refusal.code).toBe('missed-deadline-action-needs-mandatory-step');
  });
});
