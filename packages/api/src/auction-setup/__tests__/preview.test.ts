/** The preview calls: the platform's words for a rule or a step that is not saved, as recorded. */
import { ApiProblem } from '../../problem';
import { previewPolicy, type AuctionPolicyInput } from '../policies';
import { previewStep, type WorkflowStepInput } from '../workflow';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const POLICY_PREVIEW = `/api/v1/auctions/${ID}/policies/preview`;
const STEP_PREVIEW = `/api/v1/auctions/${ID}/workflow/preview`;

const MINIMUM: AuctionPolicyInput = {
  type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
  count: 4,
  preStartValidationDuration: 'PT1H',
};
const SOFT_CLOSE: AuctionPolicyInput = {
  type: 'SOFT_CLOSE_POLICY',
  reference: 'FROM_AUCTION_END_TIME',
  duration: 'PT5M',
  limit: 3,
};
const STEP_RULE = {
  type: 'STEP_BASED_OFFER_PRICE_POLICY' as const,
  order: 1,
  windowDuration: 'PT0S',
  value: 500,
  steps: [1, 2, 5],
};
const BANK_DETAILS: WorkflowStepInput = {
  type: 'BANK_DETAIL_FORM_STEP',
  phase: 'POST_AUCTION',
  name: 'Bank details',
  mandatory: true,
  deadline: 'PT48H',
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused');
  return error;
}

describe('the preview of a policy', () => {
  test('sends the policy as it would be saved, and takes no version', async () => {
    const { api, backend } = setupClientAnswering('policy-preview-200-minimum-participants.json');

    await previewPolicy(api, ID, MINIMUM);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(POLICY_PREVIEW);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(MINIMUM);
  });

  test('answers one line and the full text, under the name of the policy’s kind when it carries none', async () => {
    const { api } = setupClientAnswering('policy-preview-200-minimum-participants.json');

    const evaluations = await previewPolicy(api, ID, MINIMUM);

    expect(Object.keys(evaluations)).toEqual(['Minimum Participants Requirement Policy']);
    const evaluation = evaluations['Minimum Participants Requirement Policy'];
    expect(evaluation?.result).toBe('Minimum 4 participants required to run the Auction');
    expect(evaluation?.description).toBe(
      'Number of participants would be validated 1 Hour before Auction start time and again at Auction start time. If found less than 4, then Auction would be cancelled',
    );
  });

  test('answers under the name the policy carries', async () => {
    const { api } = setupClientAnswering('policy-preview-200-award-confirmation.json');

    const evaluations = await previewPolicy(api, ID, {
      type: 'AWARD_CONFIRMATION_POLICY',
      name: 'Award confirmation',
      confirmWithin: 'PT48H',
      onLapse: 'AWARD',
    });

    expect(evaluations['Award confirmation']?.result).toBe(
      'Auctioneer confirms or rejects the award within 2 Days of the close',
    );
  });

  test('a soft close reads as the brief quotes it', async () => {
    const { api } = setupClientAnswering('policy-preview-200-soft-close.json');

    const evaluations = await previewPolicy(api, ID, SOFT_CLOSE);

    expect(evaluations['Soft Close Policy']?.result).toBe(
      'Auction extends up to 3 times by 5 Minutes for last moment Bid protection',
    );
  });

  test('a value the policy does not take is refused with its field', async () => {
    const { api } = setupClientAnswering('policy-preview-400-soft-close.json');

    const refusal = await refusalOf(previewPolicy(api, ID, { ...SOFT_CLOSE, duration: 'PT0M' }));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      { field: 'extensionAtLeastAMinute', message: 'A soft close must add at least 1 minute' },
    ]);
  });

  test('a price progression answers one evaluation more for each of its rules, under the rule’s name', async () => {
    const { api } = setupClientAnswering('policy-preview-200-price-progression.json');

    const evaluations = await previewPolicy(api, ID, {
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        { ...STEP_RULE, name: 'Rule 1', windowDuration: 'PT30M' },
        {
          type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
          name: 'Rule 2',
          order: 2,
          windowDuration: 'PT0S',
          value: 5,
        },
      ],
    });

    expect(Object.keys(evaluations)).toEqual(['Price progression policy', 'Rule 1', 'Rule 2']);
    expect(evaluations['Rule 1']?.result).toBe(
      'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹500.',
    );
    // The progression itself has no line of its own.
    expect(evaluations['Price progression policy']?.result).toBeNull();
  });

  test('two rules of one kind without a name come back as one: the later takes the place of the earlier', async () => {
    const { api } = setupClientAnswering('policy-preview-200-unnamed-rules-of-one-kind.json');

    const evaluations = await previewPolicy(api, ID, {
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        { ...STEP_RULE, windowDuration: 'PT30M' },
        { ...STEP_RULE, order: 2, value: 100 },
      ],
    });

    expect(Object.keys(evaluations)).toEqual([
      'Price progression policy',
      'Step Based Offer Price Policy',
    ]);
    expect(evaluations['Step Based Offer Price Policy']?.result).toContain('1 step = ₹100');
  });

  test('rules that each carry a name are each answered under it, whatever their kinds', async () => {
    const { api } = setupClientAnswering('policy-preview-200-named-rules.json');

    const evaluations = await previewPolicy(api, ID, {
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        { ...STEP_RULE, name: 'Rule 1', windowDuration: 'PT30M' },
        {
          type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
          name: 'Rule 2',
          order: 2,
          windowDuration: 'PT30M',
          value: 5,
          jumpGuard: { max: 20 },
        },
        {
          type: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
          name: 'Rule 3',
          order: 3,
          windowDuration: 'PT0S',
          min: 1,
          max: 10,
        },
      ],
    });

    expect(Object.keys(evaluations)).toEqual([
      'Price progression policy',
      'Rule 1',
      'Rule 2',
      'Rule 3',
    ]);
    expect(evaluations['Rule 2']?.result).toBe(
      'Bids are increased by percentage of 5%, capped at ₹20.',
    );
    expect(evaluations['Rule 3']?.result).toBe(
      'Bids are increased in percentage range of 1% and 10%.',
    );
  });

  test('a price rule on its own is refused: its progression is previewed', async () => {
    const { api } = setupClientAnswering('policy-preview-409-price-rule-alone.json');

    const refusal = await refusalOf(previewPolicy(api, ID, STEP_RULE));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('price-rule-policy-evaluated-alone');
  });
});

describe('the preview of a step', () => {
  test('sends the step as it would be saved and answers one evaluation, not a list by name', async () => {
    const { api, backend } = setupClientAnswering('step-preview-200-bank-details.json');

    const evaluation = await previewStep(api, ID, BANK_DETAILS);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(STEP_PREVIEW);
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(BANK_DETAILS);
    expect(evaluation.result).toBe('Bank details');
    expect(evaluation.description).toBe('Required to receive refundable payments');
    expect(evaluation.details).toMatchObject({
      deadlineDescription: 'Give the bank details within 2 Days after the Award',
    });
  });

  test('a step the phase does not take as it is, is refused with what is wrong', async () => {
    const { api } = setupClientAnswering('step-preview-400-deadline.json');

    const refusal = await refusalOf(previewStep(api, ID, { ...BANK_DETAILS, deadline: undefined }));

    expect(refusal.violations).toEqual([
      {
        field: 'postAuctionDeadlineGiven',
        message: 'After the auction a mandatory step and every payment need a deadline',
      },
    ]);
  });

  test('terms answer their line, their full text and the deadline in words', async () => {
    const { api } = setupClientAnswering('step-preview-200-terms.json');

    const evaluation = await previewStep(api, ID, {
      type: 'TNC_FORM_STEP',
      name: 'Terms',
      mandatory: true,
      deadline: 'PT24H',
      tncText: '<p>Read these terms.</p>',
    });

    expect(evaluation.result).toBe('Terms and Conditions');
    expect(evaluation.description).toBe(
      'Participants are required to accept the Terms and Conditions to join the Auction',
    );
    expect(evaluation.details).toMatchObject({
      deadlineDescription: 'Accept the terms 1 Day before Auction Start Time',
    });
  });

  test('a payment before the auction answers its total as a number and each head under its name (BF-20-27)', async () => {
    const { api } = setupClientAnswering('step-preview-200-deposit.json');

    const evaluation = await previewStep(api, ID, {
      type: 'PRE_AUCTION_PAYMENT_STEP',
      name: 'Earnest money deposit',
      mandatory: true,
      mode: 'ONLINE',
      deadline: 'PT24H',
      heads: [
        {
          name: 'EMD',
          description: 'Earnest money deposit',
          type: 'DEPOSIT',
          basis: 'FIXED_AMOUNT',
          value: 50000,
          refundTerms: {
            noAward: 'REFUNDABLE',
            settlement: 'CREDITED',
            unfulfilment: 'NON_REFUNDABLE',
          },
        },
      ],
    });

    // The OpenAPI document says a line of text; the backend answers the total, a number.
    expect(evaluation.result as unknown).toBe(50000);
    // And the full text says how the evaluation went, not what the step means.
    expect(evaluation.description).toBe('Payment Heads evaluated');
    expect(evaluation.details).toMatchObject({
      EMD: {
        amount: '₹50000.00',
        type: 'Deposit',
        terms: expect.stringMatching(/^Returned if you don't win/),
      },
      deadlineDescription: 'Pay 1 Day before Auction Start Time',
    });
  });

  test('a payment after the award says of its heads that it could not determine them (BF-20-27)', async () => {
    const { api } = setupClientAnswering('step-preview-200-winner-payment.json');

    const evaluation = await previewStep(api, ID, {
      type: 'POST_AUCTION_PAYMENT_STEP',
      name: 'Winning amount',
      mandatory: true,
      mode: 'OFFLINE',
      deadline: 'PT72H',
      heads: [
        {
          name: 'Winning amount',
          description: 'The price of the winning bid',
          type: 'PRICE',
          basis: 'PERCENTAGE_OF_PRICE',
          value: 100,
          refundTerms: { unfulfilment: 'REFUNDABLE' },
        },
      ],
    });

    expect(evaluation.result).toBe('100% of Winning Price');
    expect(evaluation.description).toBe("Couldn't determine Payment Heads");
  });
});
