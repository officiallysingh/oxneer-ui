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
import { addPolicy, deletePolicy, updatePolicy } from '../policies';
import { getSetupSummary } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const RULES = `/api/v1/auctions/${ID}/post-auction-rules`;
const POLICIES = `/api/v1/auctions/${ID}/policies`;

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

describe('the policies of a set award, each changed on its own', () => {
  const RANDOM: TieBreakingPolicyInput = {
    type: 'RANDOM_TIE_BREAKING_POLICY',
    name: 'A tie is broken at random',
  };
  const WINNER_RULE = {
    type: 'WINNER_DETERMINATION_POLICY',
    name: 'Highest bid wins',
    pricing: 'FIRST_PRICE',
  } as const;

  test('the winner rule is renamed under its id, whole, with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('policy-put-200-winner-rule.json');

    const saved = await updatePolicy(api, ID, ID, WINNER_RULE, '"3"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"3"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(WINNER_RULE);
    expect(saved.etag).toBe('"4"');
  });

  test('the winner rule reads back under its new name, still at first price', async () => {
    const { api } = setupClientAnswering('auction-with-winner-rule-renamed-200.json');

    const { data } = await getAuction(api, ID);
    const rule = (data.policies ?? []).find(
      (policy) => policy.type && nameOf(policy.type) === 'WINNER_DETERMINATION_POLICY',
    ) as { name?: string; pricing?: Parameters<typeof nameOf>[0] } | undefined;

    expect(rule?.name).toBe('Highest bid wins');
    expect(rule?.pricing && nameOf(rule.pricing)).toBe('FIRST_PRICE');
  });

  test('the winner rule at second price is refused: it is not built yet', async () => {
    const { api } = setupClientAnswering('policy-put-400-winner-pricing-not-available.json');

    const refusal = await refusalOf(
      updatePolicy(api, ID, ID, { ...WINNER_RULE, pricing: 'SECOND_PRICE' }, '"6"'),
    );

    expect(refusal.status).toBe(400);
    expect(refusal.code).toBe('winner-pricing-not-available');
    expect(refusal.detail).toContain('Second price is not available yet');
  });

  test('a tie rule is not changed into the other one', async () => {
    const { api } = setupClientAnswering('policy-put-409-type-mismatch.json');

    const refusal = await refusalOf(updatePolicy(api, ID, ID, RANDOM, '"7"'));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('policy-update-type-mismatch');
  });

  test('nor is the other one added beside it', async () => {
    const { api } = setupClientAnswering('policy-post-409-tie-breaking-already-set.json');

    const refusal = await refusalOf(addPolicy(api, ID, RANDOM));

    expect(refusal.code).toBe('tie-breaking-already-set');
    expect(refusal.detail).toContain('delete it before adding Random Tie Breaking Policy');
  });

  test('so the saved tie rule is deleted, then the other one added, each without the auction’s version', async () => {
    const deleting = setupClientAnswering('policy-delete-200-tie-breaking.json');
    const deleted = await deletePolicy(deleting.api, ID, ID);

    expect(deleting.backend.onlyCall.method).toBe('DELETE');
    expect(deleting.backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(deleted.etag).toBe('"8"');

    const adding = setupClientAnswering('policy-post-201-tie-breaking.json');
    const added = await addPolicy(adding.api, ID, RANDOM);

    expect(adding.backend.onlyCall.method).toBe('POST');
    expect(adding.backend.onlyCall.path).toBe(POLICIES);
    expect(JSON.parse(String(adding.backend.onlyCall.body))).toEqual(RANDOM);
    expect(added.etag).toBe('"9"');
  });

  test('a tie rule is not added to an auction whose offers can’t tie', async () => {
    const { api } = setupClientAnswering('policy-post-409-tie-not-for-mechanism.json');

    const refusal = await refusalOf(addPolicy(api, ID, EARLIEST));

    expect(refusal.code).toBe('policy-not-for-mechanism');
    expect(refusal.detail).toBe(
      'Earliest Offer Tie Breaking Policy does not apply to Open auctions',
    );
  });

  test('a tie rule left behind by a change of the mechanism stays, and the summary asks to remove it', async () => {
    const reading = setupClientAnswering('auction-with-tie-rule-left-behind-200.json');
    const { data } = await getAuction(reading.api, ID);

    expect(data.protocol?.mechanism && nameOf(data.protocol.mechanism)).toBe('OPEN');
    expect(
      (data.policies ?? []).some(
        (policy) => policy.type && nameOf(policy.type) === 'RANDOM_TIE_BREAKING_POLICY',
      ),
    ).toBe(true);

    const { api } = setupClientAnswering('setup-summary-award-tie-not-for-mechanism-200.json');
    const summary = await getSetupSummary(api, ID);

    expect(summary.steps?.AWARD?.missing).toEqual([
      {
        code: 'setup.policy.not.for.mechanism',
        message: 'Random Tie Breaking Policy does not apply to Open auctions, remove it',
      },
    ]);
  });

  test('the award confirmation is changed under its id, whole, with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('policy-put-200-award-confirmation.json');
    const changed: AwardConfirmationPolicyInput = {
      ...CONFIRMATION,
      confirmWithin: 'PT48H',
      onLapse: 'AWARD',
    };

    const saved = await updatePolicy(api, ID, ID, changed, '"9"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"9"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(changed);
    expect(saved.etag).toBe('"10"');
  });

  test('an award confirmation of no time is refused at its time, named without the first save’s place', async () => {
    const { api } = setupClientAnswering('policy-post-400-confirm-within.json');

    const refusal = await refusalOf(addPolicy(api, ID, { ...CONFIRMATION, confirmWithin: 'PT0S' }));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      { field: 'confirmWithin', message: 'must be longer than or equal to 1 milli' },
    ]);
  });
});
