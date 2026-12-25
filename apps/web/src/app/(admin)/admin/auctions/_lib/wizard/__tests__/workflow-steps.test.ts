import type { Auction, WorkflowStep } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import { newHeadDraft } from '../payment-heads';

/** A refused property as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});
import {
  STEP_KINDS,
  nextDraftKey,
  heldKindsOf,
  kindsStillToAdd,
  newStepDraft,
  savedStepsOf,
  stepDraftOf,
  stepDraftProblemsOf,
  stepInputOf,
  stepLine,
  stepProblemsOf,
  stepToDescribe,
  type StepDraft,
} from '../workflow-steps';

const TERMS: StepDraft = {
  ...newStepDraft('TNC_FORM_STEP', 'a'),
  tncText: '<p>Be fair.</p>',
  deadline: 'PT24H',
};
const BANK = newStepDraft('BANK_DETAIL_FORM_STEP', 'b');

describe('a new step', () => {
  test('starts mandatory, without a deadline of its own, with a name a participant can read', () => {
    expect(newStepDraft('TNC_FORM_STEP', 'a')).toEqual({
      key: 'a',
      kind: 'TNC_FORM_STEP',
      name: 'Terms and conditions',
      description: 'Read and accept the terms and conditions of this auction.',
      mandatory: true,
      deadline: '',
      termsAs: 'TEXT',
      tncText: '',
      tncBlobId: '',
      typeId: '',
      revision: 0,
      manualApproval: false,
      mode: 'ONLINE',
      heads: [],
    });
    expect(BANK.name).toBe('Bank details');
    expect(newStepDraft('PARTICIPATION_FORM_STEP', 'c').name).toBe('Participation form');
    expect(newStepDraft('FORM_STEP', 'd').name).toBe('Additional details');
  });

  test('of a kind an auction takes once is offered until it is there', () => {
    expect(kindsStillToAdd([])).toEqual([
      'TNC_FORM_STEP',
      'PARTICIPATION_FORM_STEP',
      'FORM_STEP',
      'BANK_DETAIL_FORM_STEP',
      'PRE_AUCTION_PAYMENT_STEP',
    ]);
    expect(kindsStillToAdd(['TNC_FORM_STEP'])).toEqual([
      'PARTICIPATION_FORM_STEP',
      'FORM_STEP',
      'BANK_DETAIL_FORM_STEP',
      'PRE_AUCTION_PAYMENT_STEP',
    ]);
    // A custom form and a payment can be asked for any number of times.
    expect(
      kindsStillToAdd([
        'BANK_DETAIL_FORM_STEP',
        'TNC_FORM_STEP',
        'PARTICIPATION_FORM_STEP',
        'FORM_STEP',
        'PRE_AUCTION_PAYMENT_STEP',
      ]),
    ).toEqual(['FORM_STEP', 'PRE_AUCTION_PAYMENT_STEP']);
  });
});

describe('a step as it is checked', () => {
  test('needs a name', () => {
    expect(stepDraftProblemsOf({ ...BANK, name: '  ' })).toEqual({ name: 'Give the step a name.' });
    expect(stepDraftProblemsOf(BANK)).toEqual({});
  });

  test('terms need a text: an editor left empty holds none', () => {
    const empty = 'Terms and conditions need a text or an uploaded file';
    expect(stepDraftProblemsOf({ ...TERMS, tncText: '' })).toEqual({ terms: empty });
    expect(stepDraftProblemsOf({ ...TERMS, tncText: '<p></p>' })).toEqual({ terms: empty });
    expect(stepDraftProblemsOf({ ...TERMS, tncText: '<p>&nbsp; </p>' })).toEqual({
      terms: empty,
    });
    expect(stepDraftProblemsOf(TERMS)).toEqual({});
  });

  test('terms given as a document need the document, whatever text was typed before', () => {
    const asDocument: StepDraft = { ...TERMS, termsAs: 'DOCUMENT' };

    expect(stepDraftProblemsOf(asDocument)).toEqual({
      terms: 'Terms and conditions need a text or an uploaded file',
    });
    expect(stepDraftProblemsOf({ ...asDocument, tncBlobId: 'f1' })).toEqual({});
    expect(stepDraftProblemsOf({ ...asDocument, tncText: '', tncBlobId: 'f1' })).toEqual({});
  });

  test('a saved step keeps a description: the backend does not take it away', () => {
    const saved = { description: 'Read them.' };
    const kept = 'A saved description can be changed, but not removed.';

    expect(stepDraftProblemsOf({ ...BANK, description: ' ' }, saved)).toEqual({
      description: kept,
    });
    expect(stepDraftProblemsOf({ ...BANK, description: 'Other words.' }, saved)).toEqual({});
    expect(stepDraftProblemsOf({ ...BANK, description: '' }, { description: '' })).toEqual({});
    expect(stepDraftProblemsOf({ ...BANK, description: '' })).toEqual({});
  });
});

describe('a step as it is sent', () => {
  test('terms carry their text and their deadline, and no phase: they are before the auction only', () => {
    expect(stepInputOf(TERMS, 'PRE_AUCTION')).toEqual({
      type: 'TNC_FORM_STEP',
      name: 'Terms and conditions',
      description: 'Read and accept the terms and conditions of this auction.',
      mandatory: true,
      deadline: 'PT24H',
      tncText: '<p>Be fair.</p>',
    });
  });

  test('terms given as a document name it, and send no text', () => {
    const sent = stepInputOf({ ...TERMS, termsAs: 'DOCUMENT', tncBlobId: 'f1' }, 'PRE_AUCTION');

    expect(sent).toEqual(expect.objectContaining({ type: 'TNC_FORM_STEP', tncBlobId: 'f1' }));
    expect(sent).not.toHaveProperty('tncText');
    expect(stepInputOf({ ...TERMS, tncBlobId: 'f1' }, 'PRE_AUCTION')).not.toHaveProperty(
      'tncBlobId',
    );
  });

  test('bank details carry their phase; no deadline of their own is none sent, never zero', () => {
    expect(stepInputOf({ ...BANK, mandatory: false }, 'PRE_AUCTION')).toEqual({
      type: 'BANK_DETAIL_FORM_STEP',
      phase: 'PRE_AUCTION',
      name: 'Bank details',
      description: 'Choose the bank account refunds are paid to.',
      mandatory: false,
    });
    expect(stepInputOf({ ...BANK, deadline: 'PT0S' }, 'PRE_AUCTION')).not.toHaveProperty(
      'deadline',
    );
  });

  test('an emptied description is left to the platform, the name is trimmed', () => {
    const sent = stepInputOf(
      { ...BANK, name: ' Refund account ', description: ' ' },
      'PRE_AUCTION',
    );

    expect(sent.name).toBe('Refund account');
    expect(sent).not.toHaveProperty('description');
  });
});

describe('a step said in a line', () => {
  test('says whether it must be done and by when', () => {
    expect(stepLine({ mandatory: true, deadline: 'PT24H' }, 'PRE_AUCTION')).toBe(
      'Mandatory · due 24 hours before the start',
    );
    expect(stepLine({ mandatory: false, deadline: '' }, 'PRE_AUCTION')).toBe(
      'Optional · by the start',
    );
    expect(stepLine({ mandatory: true, deadline: 'PT1H30M' }, 'PRE_AUCTION')).toBe(
      'Mandatory · due 1 hour 30 minutes before the start',
    );
  });
});

describe('the steps an auction has saved', () => {
  const held = {
    ...auctionIn('DRAFT'),
    workflow: [
      {
        id: 's2',
        type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
        name: 'Bank details',
        order: 2,
        phase: { PRE_AUCTION: 'Pre Auction' },
        mandatory: true,
        participantOnly: false,
      },
      {
        id: 's9',
        type: { POST_AUCTION_PAYMENT_STEP: 'Post Auction Payment Step' },
        name: 'Balance',
        order: 1,
        phase: { POST_AUCTION: 'Post Auction' },
        mandatory: true,
        deadline: 'PT48H',
        participantOnly: false,
      },
      {
        id: 's1',
        type: { TNC_FORM_STEP: 'TnC Form Step' },
        name: 'Terms and conditions',
        order: 1,
        phase: { PRE_AUCTION: 'Pre Auction' },
        description: 'Read them.',
        mandatory: true,
        deadline: 'PT24H',
        tncText: null,
        tncBlobId: 'f1',
        participantOnly: true,
      },
    ],
  } as unknown as Auction;

  test('are those of the phase, in the platform’s order', () => {
    expect(savedStepsOf(held, 'PRE_AUCTION')).toEqual([
      {
        id: 's1',
        type: 'TNC_FORM_STEP',
        kindLabel: 'Terms and conditions',
        name: 'Terms and conditions',
        mandatory: true,
        deadline: 'PT24H',
        participantOnly: true,
        draft: {
          key: 's1',
          kind: 'TNC_FORM_STEP',
          name: 'Terms and conditions',
          description: 'Read them.',
          mandatory: true,
          deadline: 'PT24H',
          termsAs: 'DOCUMENT',
          tncText: '',
          tncBlobId: 'f1',
          typeId: '',
          revision: 0,
          manualApproval: false,
          mode: 'ONLINE',
          heads: [],
        },
      },
      {
        id: 's2',
        type: 'BANK_DETAIL_FORM_STEP',
        kindLabel: 'Bank details',
        name: 'Bank details',
        mandatory: true,
        deadline: '',
        participantOnly: false,
        draft: {
          key: 's2',
          kind: 'BANK_DETAIL_FORM_STEP',
          name: 'Bank details',
          description: '',
          mandatory: true,
          deadline: '',
          termsAs: 'TEXT',
          tncText: '',
          tncBlobId: '',
          typeId: '',
          revision: 0,
          manualApproval: false,
          mode: 'ONLINE',
          heads: [],
        },
      },
    ]);
    expect(savedStepsOf(held, 'POST_AUCTION').map((step) => step.id)).toEqual(['s9']);
  });

  test('of a kind the screen has no editor for carry no draft', () => {
    const withAnother = {
      ...held,
      workflow: [{ id: 's7', type: { KYC_STEP: 'KYC Step' }, phase: { POST_AUCTION: 'Post' } }],
    } as unknown as Auction;

    expect(savedStepsOf(withAnother, 'POST_AUCTION')[0]?.draft).toBeNull();
    expect(
      stepDraftOf({ id: 's5', type: { KYC_STEP: 'KYC Step' } } as unknown as WorkflowStep),
    ).toBeNull();
  });

  test('terms held as a text start their editor with the text', () => {
    const draft = stepDraftOf({
      id: 's1',
      type: { TNC_FORM_STEP: 'TnC Form Step' },
      name: 'Terms of sale',
      mandatory: false,
      tncText: '<p>Be fair.</p>',
      tncBlobId: null,
    } as unknown as WorkflowStep);

    expect(draft).toEqual(
      expect.objectContaining({
        termsAs: 'TEXT',
        tncText: '<p>Be fair.</p>',
        tncBlobId: '',
        mandatory: false,
        description: '',
      }),
    );
  });

  test('name their kinds across both phases: bank details are asked once in all', () => {
    expect(heldKindsOf(held)).toEqual([
      'BANK_DETAIL_FORM_STEP',
      'POST_AUCTION_PAYMENT_STEP',
      'TNC_FORM_STEP',
    ]);
    expect(heldKindsOf(auctionIn('DRAFT'))).toEqual([]);
  });

  test('are none where the auction has no workflow yet', () => {
    expect(savedStepsOf(auctionIn('DRAFT'), 'PRE_AUCTION')).toEqual([]);
  });
});

describe('a refused change of a saved step', () => {
  test('is said at the field of each refused property', () => {
    const refusal = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        violation('textOrFileGiven', 'Terms and conditions need a text or an uploaded file'),
        violation('deadline', 'A deadline must be more than zero'),
        violation('name', 'must not be blank'),
      ],
    );

    expect(stepProblemsOf(refusal)).toEqual({
      terms: 'Terms and conditions need a text or an uploaded file',
      deadline: 'A deadline must be more than zero',
      name: 'must not be blank',
    });
  });

  test('about the step as a whole is said in the backend’s sentence', () => {
    expect(
      stepProblemsOf(
        refused(
          409,
          'workflow-step-already-exists',
          'Bank Detail Form Step already exists in the Auction Workflow',
        ),
      ),
    ).toEqual({ step: 'Bank Detail Form Step already exists in the Auction Workflow' });
    expect(
      stepProblemsOf(refused(404, 'workflow-step-not-found', 'Requested Workflow Step not found')),
    ).toEqual({ step: 'Requested Workflow Step not found' });
  });

  test('a document that is no longer there is said at the terms, with what to do', () => {
    expect(stepProblemsOf(refused(404, 'blob-not-found', 'File not found'))).toEqual({
      terms: 'The uploaded document is no longer there: upload it again.',
    });
  });

  test('is not the step’s to say when it is about something else', () => {
    expect(stepProblemsOf(refused(409, 'auction-setup-frozen', 'Not allowed'))).toBeNull();
    expect(
      stepProblemsOf(
        refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
          violation('somethingElse', 'no'),
        ]),
      ),
    ).toBeNull();
    expect(stepProblemsOf(new Error('offline'))).toBeNull();
  });
});

describe('a step that asks for a form', () => {
  const PROFILE: StepDraft = {
    ...newStepDraft('PARTICIPATION_FORM_STEP', 'p'),
    typeId: 't1',
    revision: 2,
    manualApproval: true,
  };
  const EXTRA: StepDraft = { ...newStepDraft('FORM_STEP', 'e'), typeId: 't1', revision: 1 };

  test('needs the form chosen, with one of its versions', () => {
    const needed = { form: 'Choose the form participants fill.' };

    expect(stepDraftProblemsOf(newStepDraft('PARTICIPATION_FORM_STEP', 'p'))).toEqual(needed);
    expect(stepDraftProblemsOf(newStepDraft('FORM_STEP', 'e'))).toEqual(needed);
    expect(stepDraftProblemsOf({ ...EXTRA, revision: 0 })).toEqual(needed);
    expect(stepDraftProblemsOf(PROFILE)).toEqual({});
    expect(stepDraftProblemsOf(EXTRA)).toEqual({});
  });

  test('the participation form is sent with its form, its version and who approves, and no phase', () => {
    expect(stepInputOf({ ...PROFILE, deadline: 'PT24H' }, 'PRE_AUCTION')).toEqual({
      type: 'PARTICIPATION_FORM_STEP',
      name: 'Participation form',
      description: 'Fill in the form to take part in this auction.',
      mandatory: true,
      deadline: 'PT24H',
      typeId: 't1',
      revision: 2,
      manualApproval: true,
    });
  });

  test('a custom form is sent with its phase, its form and its version', () => {
    expect(stepInputOf({ ...EXTRA, mandatory: false }, 'PRE_AUCTION')).toEqual({
      type: 'FORM_STEP',
      phase: 'PRE_AUCTION',
      name: 'Additional details',
      description: 'Fill in the form.',
      mandatory: false,
      typeId: 't1',
      revision: 1,
    });
  });

  test('saved, starts its editor from the form, the version and the approval it holds', () => {
    const draft = stepDraftOf({
      id: 's4',
      type: { PARTICIPATION_FORM_STEP: 'Participation Form Step' },
      name: 'Bidder profile',
      mandatory: true,
      manualApproval: true,
      typeId: 't1',
      revision: 2,
    } as unknown as WorkflowStep);

    expect(draft).toEqual(
      expect.objectContaining({
        kind: 'PARTICIPATION_FORM_STEP',
        typeId: 't1',
        revision: 2,
        manualApproval: true,
      }),
    );
  });

  test('a refused form is said at the form: its properties, and what the backend says of the form', () => {
    expect(
      stepProblemsOf(
        refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
          violation('typeId', 'must not be empty'),
        ]),
      ),
    ).toEqual({ form: 'must not be empty' });
    expect(
      stepProblemsOf(
        refused(404, 'managed-type-revision-not-found', 'Revision 9 of the managed type not found'),
      ),
    ).toEqual({ form: 'Revision 9 of the managed type not found' });
    expect(
      stepProblemsOf(
        refused(409, 'managed-type-deleted', "The managed type 'Bidder profile' is deleted"),
      ),
    ).toEqual({ form: "The managed type 'Bidder profile' is deleted" });
    expect(
      stepProblemsOf(refused(409, 'managed-type-kind-mismatch', 'A Form is needed here')),
    ).toEqual({ form: 'A Form is needed here' });
    expect(
      stepProblemsOf(refused(404, 'managed-type-not-found', 'Managed Type not found')),
    ).toEqual({ form: 'Managed Type not found' });
  });
});

describe('a step that asks for a payment', () => {
  const RULES = { phase: 'PRE_AUCTION', direction: 'FORWARD', currency: 'INR' } as const;
  const START = newStepDraft('PRE_AUCTION_PAYMENT_STEP', 'pay');
  const EMD = {
    ...newHeadDraft('DEPOSIT', 'a'),
    name: 'EMD',
    description: 'Earnest money deposit',
    value: '50000',
  };
  const FEE = {
    ...newHeadDraft('FEE', 'b'),
    name: 'Participation fee',
    description: 'For taking part',
    value: '1000',
  };
  const GST = {
    ...newHeadDraft('TAX', 'c'),
    name: 'GST',
    description: 'GST on the fee',
    value: '18',
    baseHead: 'Participation fee',
  };
  const DEPOSIT: StepDraft = { ...START, name: 'Earnest money deposit', heads: [EMD, FEE, GST] };

  test('starts paid online, with one deposit whose refund terms are preset', () => {
    expect(START.name).toBe('Payment');
    expect(START.mode).toBe('ONLINE');
    expect(START.heads).toEqual([newHeadDraft('DEPOSIT', 'pay-head-1')]);
  });

  test('needs at least one head, and every head whole', () => {
    expect(stepDraftProblemsOf({ ...START, heads: [] }, undefined, RULES)).toEqual({
      heads: 'A payment asks for at least one head.',
    });
    expect(stepDraftProblemsOf(START, undefined, RULES)).toEqual({
      heads: 'Check the heads of the payment.',
    });
    expect(stepDraftProblemsOf(DEPOSIT, undefined, RULES)).toEqual({});
  });

  test('is sent with how it is paid, its deadline and its heads, and no phase', () => {
    expect(stepInputOf({ ...DEPOSIT, deadline: 'PT24H', heads: [EMD] }, 'PRE_AUCTION')).toEqual({
      type: 'PRE_AUCTION_PAYMENT_STEP',
      name: 'Earnest money deposit',
      description: 'Pay to take part in this auction.',
      mandatory: true,
      deadline: 'PT24H',
      mode: 'ONLINE',
      heads: [
        {
          name: 'EMD',
          description: 'Earnest money deposit',
          type: 'DEPOSIT',
          basis: 'FIXED_AMOUNT',
          value: 50000,
          refundTerms: {
            noAward: 'REFUNDABLE',
            settlement: 'REFUNDABLE',
            unfulfilment: 'NON_REFUNDABLE',
          },
        },
      ],
    });
  });

  test('saved, starts its editor from its mode and its heads, in the screen’s order', () => {
    const draft = stepDraftOf({
      id: 's6',
      type: { PRE_AUCTION_PAYMENT_STEP: 'Pre Auction Payment Step' },
      name: 'Earnest money deposit',
      mandatory: true,
      deadline: 'PT24H',
      mode: { OFFLINE: 'Offline' },
      heads: [
        {
          name: 'GST',
          description: 'GST on the fee',
          type: { TAX: 'Tax' },
          basis: { PERCENTAGE_OF_HEAD: 'Percentage of Head' },
          value: 18,
          baseHead: 'Participation fee',
          refundTerms: null,
        },
        {
          name: 'Participation fee',
          description: 'For taking part',
          type: { FEE: 'Fee' },
          basis: { FIXED_AMOUNT: 'Fixed Amount' },
          value: 1000,
          baseHead: null,
          refundTerms: {
            noAward: { NON_REFUNDABLE: 'Non-refundable' },
            settlement: { NON_REFUNDABLE: 'Non-refundable' },
            unfulfilment: { NON_REFUNDABLE: 'Non-refundable' },
          },
        },
      ],
    } as unknown as WorkflowStep);

    expect(draft?.kind).toBe('PRE_AUCTION_PAYMENT_STEP');
    expect(draft?.mode).toBe('OFFLINE');
    expect(draft?.heads.map((head) => `${head.name} ${head.type} ${head.value}`)).toEqual([
      'Participation fee FEE 1000',
      'GST TAX 18',
    ]);
  });

  test('a refused head is said at the heads: the backend names the rule, not the head', () => {
    expect(
      stepProblemsOf(
        refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
          violation('heads[].basisOfType', 'A TAX is a PERCENTAGE_OF_HEAD'),
          violation('noAwardAnswered', 'Every head except a TAX answers noAward'),
          violation('mode', 'must not be null'),
        ]),
      ),
    ).toEqual({
      heads: 'A TAX is a PERCENTAGE_OF_HEAD Every head except a TAX answers noAward',
      mode: 'must not be null',
    });
    for (const property of ['heads', 'withoutPriceHeads', 'baseHeadsOfStep', 'headNamesUnique']) {
      expect(
        stepProblemsOf(
          refused(400, 'x', 'Request validation failed', [violation(property, 'No.')]),
        ),
      ).toEqual({ heads: 'No.' });
    }
  });

  test('an amount the currency can’t hold and a deposit only a sale can count are said at the heads', () => {
    expect(
      stepProblemsOf(
        refused(409, 'payment-head-amount-too-precise', 'The amount ₹10.005 has more decimals'),
      ),
    ).toEqual({ heads: 'The amount ₹10.005 has more decimals' });
    expect(
      stepProblemsOf(refused(409, 'payment-head-forward-only', 'Only a forward auction takes it')),
    ).toEqual({ heads: 'Only a forward auction takes it' });
  });
});

describe('a step after the auction', () => {
  const AFTER = { phase: 'POST_AUCTION', direction: 'FORWARD', currency: 'INR' } as const;
  const DEADLINE_NEEDED = 'After the auction a mandatory step and every payment need a deadline';
  const WINNER_PAYMENT = newStepDraft('POST_AUCTION_PAYMENT_STEP', 'w');

  test('is a custom form, bank details or a payment of the winner; bank details once in all', () => {
    expect(kindsStillToAdd([], 'POST_AUCTION')).toEqual([
      'FORM_STEP',
      'BANK_DETAIL_FORM_STEP',
      'POST_AUCTION_PAYMENT_STEP',
    ]);
    expect(
      kindsStillToAdd(['BANK_DETAIL_FORM_STEP', 'POST_AUCTION_PAYMENT_STEP'], 'POST_AUCTION'),
    ).toEqual(['FORM_STEP', 'POST_AUCTION_PAYMENT_STEP']);
    // Before the auction the winner's payment is not offered.
    expect(kindsStillToAdd([])).not.toContain('POST_AUCTION_PAYMENT_STEP');
  });

  test('a payment of the winner starts with the whole price where the auction sells', () => {
    expect(WINNER_PAYMENT.name).toBe('Payment');
    expect(WINNER_PAYMENT.mandatory).toBe(true);
    expect(WINNER_PAYMENT.heads).toEqual([
      expect.objectContaining({
        name: 'Winning amount',
        description: 'The price of the winning bid',
        type: 'PRICE',
        basis: 'PERCENTAGE_OF_PRICE',
        value: '100',
      }),
    ]);
  });

  test('a payment of the winner starts with a fee where the auction buys: its winner is paid', () => {
    const bought = newStepDraft('POST_AUCTION_PAYMENT_STEP', 'w', 'REVERSE');

    expect(bought.heads).toEqual([expect.objectContaining({ type: 'FEE', name: '', value: '' })]);
  });

  test('that is mandatory, and every payment, needs a deadline', () => {
    expect(stepDraftProblemsOf({ ...BANK, mandatory: true }, undefined, AFTER)).toEqual({
      deadline: DEADLINE_NEEDED,
    });
    expect(stepDraftProblemsOf({ ...BANK, mandatory: false }, undefined, AFTER)).toEqual({});
    expect(stepDraftProblemsOf(WINNER_PAYMENT, undefined, AFTER)).toEqual({
      deadline: DEADLINE_NEEDED,
    });
    expect(stepDraftProblemsOf({ ...WINNER_PAYMENT, deadline: 'PT72H' }, undefined, AFTER)).toEqual(
      {},
    );
    // Before the auction a step without a deadline of its own is due by the start.
    expect(stepDraftProblemsOf({ ...BANK, mandatory: true })).toEqual({});
  });

  test('a payment that takes a share of the price is mandatory', () => {
    const optional = { ...WINNER_PAYMENT, deadline: 'PT72H', mandatory: false };

    expect(stepDraftProblemsOf(optional, undefined, AFTER)).toEqual({
      heads: 'Only a mandatory payment takes a share of the price.',
    });
  });

  test('is sent: the payment by its type, its heads answering what a winner’s payment answers', () => {
    expect(stepInputOf({ ...WINNER_PAYMENT, deadline: 'PT72H' }, 'POST_AUCTION')).toEqual({
      type: 'POST_AUCTION_PAYMENT_STEP',
      name: 'Payment',
      description: 'Pay what is due after the award.',
      mandatory: true,
      deadline: 'PT72H',
      mode: 'ONLINE',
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
    expect(stepInputOf({ ...BANK, mandatory: false }, 'POST_AUCTION')).toEqual({
      type: 'BANK_DETAIL_FORM_STEP',
      phase: 'POST_AUCTION',
      name: 'Bank details',
      description: 'Choose the bank account refunds are paid to.',
      mandatory: false,
    });
  });

  test('saved, a payment of the winner starts its editor from its mode and its heads', () => {
    const draft = stepDraftOf({
      id: 's9',
      type: { POST_AUCTION_PAYMENT_STEP: 'Post Auction Payment Step' },
      name: 'Winning amount',
      description: 'Pay the price.',
      order: 2,
      phase: { POST_AUCTION: 'Post Auction' },
      mandatory: true,
      deadline: 'PT72H',
      mode: { OFFLINE: 'Offline' },
      heads: [
        {
          name: 'Winning amount',
          description: 'The price of the winning bid',
          type: { PRICE: 'Price' },
          basis: { PERCENTAGE_OF_PRICE: 'Percentage of Price' },
          value: 60,
          baseHead: null,
          refundTerms: {
            noAward: null,
            settlement: null,
            unfulfilment: { REFUNDABLE: 'Refundable' },
          },
        },
      ],
    } as never);

    expect(draft).toEqual(
      expect.objectContaining({ kind: 'POST_AUCTION_PAYMENT_STEP', mode: 'OFFLINE' }),
    );
    expect(draft?.heads).toEqual([
      expect.objectContaining({ type: 'PRICE', value: '60', name: 'Winning amount' }),
    ]);
    expect(draft?.heads[0]?.refundTerms.unfulfilment).toBe('REFUNDABLE');
  });

  test('a refusal of its deadline is said at the deadline, of its heads at the heads', () => {
    const invalid = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        violation('postAuctionDeadlineGiven', DEADLINE_NEEDED),
        violation('priceHeadsMandatory', 'Only a mandatory payment takes a PRICE head'),
        violation('withoutCredit', 'Only a pre-auction DEPOSIT is CREDITED towards the price'),
      ],
    );

    expect(stepProblemsOf(invalid)).toEqual({
      deadline: DEADLINE_NEEDED,
      heads:
        'Only a mandatory payment takes a PRICE head Only a pre-auction DEPOSIT is CREDITED towards the price',
    });
    expect(
      stepProblemsOf(refused(409, 'price-heads-above-full-price', 'They would make up 130%.')),
    ).toEqual({ heads: 'They would make up 130%.' });
  });
});

describe('a step as it is described', () => {
  test('is the step as it would be saved', () => {
    expect(stepToDescribe(TERMS, 'PRE_AUCTION')).toEqual(stepInputOf(TERMS, 'PRE_AUCTION'));
    expect(stepToDescribe(BANK, 'POST_AUCTION')).toEqual(stepInputOf(BANK, 'POST_AUCTION'));
  });

  test('is nothing while the form finds the step wrong', () => {
    expect(stepToDescribe({ ...TERMS, tncText: '' }, 'PRE_AUCTION')).toBeNull();
    expect(stepToDescribe({ ...BANK, name: ' ' }, 'POST_AUCTION')).toBeNull();
  });

  test('is nothing while a saved step has lost the description it must keep', () => {
    const emptied = { ...BANK, description: '' };

    expect(stepToDescribe(emptied, 'POST_AUCTION', { description: 'Was there.' })).toBeNull();
    expect(stepToDescribe(emptied, 'POST_AUCTION')).not.toBeNull();
  });
});

describe('the key of a step made on the screen', () => {
  const draft = (key: string) => newStepDraft(STEP_KINDS[0], key);

  test('is the first where no step was made yet', () => {
    expect(nextDraftKey([])).toBe('draft-1');
  });

  test('is one no step of the list has, whatever was made before the screen was left', () => {
    expect(nextDraftKey([draft('draft-1'), draft('draft-2')])).toBe('draft-3');
    // One was deleted meanwhile: the highest counts, not how many there are.
    expect(nextDraftKey([draft('draft-4')])).toBe('draft-5');
  });
});
