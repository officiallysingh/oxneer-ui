/** @jest-environment node */
import { ApiProblem, type Auction, type PropertyDefinition } from '@oxneer/api';

import {
  accountEntryOf,
  actLabelOf,
  actQuestionOf,
  actRefusalOf,
  defaultQuestionOf,
  entryDialogOf,
  entryKindOf,
  formEntryOf,
  missedTextOf,
  paymentEntryOf,
  paymentProblemsOf,
  paymentTypedOf,
  refusalInOneSentence,
} from '../act-for-participant';
import type { StepDetail } from '../participant-detail';

const ZONE = 'Asia/Kolkata';

/** A deposit that is still to pay: each test changes what it is about. */
function step(more: Partial<StepDetail> = {}): StepDetail {
  return {
    stepId: 's1',
    awardId: null,
    name: 'Earnest money deposit',
    type: 'PRE_AUCTION_PAYMENT_STEP',
    phase: 'PRE_AUCTION',
    mandatory: true,
    participantOnly: false,
    state: 'PENDING',
    due: null,
    missed: false,
    doneForThemAt: null,
    rejectionReason: null,
    evidence: null,
    latePayment: null,
    duplicatePayment: null,
    latePaymentDeclinedAt: null,
    hasForm: false,
    takesFiles: true,
    reportedReceiptIds: [],
    updatedAt: null,
    history: [],
    ...more,
  };
}

const FORM = step({ name: 'Bidder profile', type: 'PARTICIPATION_FORM_STEP', hasForm: true });
const ACCOUNT = step({ name: 'Refund account', type: 'BANK_DETAIL_FORM_STEP', mandatory: false });
const WINNERS = step({
  name: 'Winning amount',
  type: 'POST_AUCTION_PAYMENT_STEP',
  phase: 'POST_AUCTION',
  awardId: 'award-1',
});

describe('entryKindOf', () => {
  it.each([
    ['PARTICIPATION_FORM_STEP', 'form'],
    ['FORM_STEP', 'form'],
    ['BANK_DETAIL_FORM_STEP', 'account'],
    ['PRE_AUCTION_PAYMENT_STEP', 'payment'],
    ['POST_AUCTION_PAYMENT_STEP', 'payment'],
    ['TNC_FORM_STEP', null],
  ] as const)('of a %s is %s', (type, kind) => {
    expect(entryKindOf({ type })).toBe(kind);
  });
});

describe('actLabelOf', () => {
  it('names completing by what the step asks for', () => {
    expect(actLabelOf('complete', step())).toBe('Record a payment…');
    expect(actLabelOf('complete', FORM)).toBe('Fill in for them…');
    expect(actLabelOf('complete', ACCOUNT)).toBe('Choose their account…');
  });

  it('names the other actions the same on every step', () => {
    expect(actLabelOf('change', FORM)).toBe('Change…');
    expect(actLabelOf('skip', ACCOUNT)).toBe('Skip for them');
    expect(actLabelOf('acceptLate', WINNERS)).toBe('Accept the payment');
    expect(actLabelOf('declineLate', WINNERS)).toBe('Decline');
    expect(actLabelOf('declareDefault', WINNERS)).toBe('End the auction…');
  });
});

describe('entryDialogOf', () => {
  it('calls recording a payment what the guide calls it, and says whose step it is', () => {
    expect(entryDialogOf('complete', step(), 'Asha Rao')).toEqual({
      title: 'Record a payment made outside the platform',
      description:
        'For “Earnest money deposit” of Asha Rao. The step is completed at once, without a separate confirmation. Asha Rao is emailed that it was done for them.',
      saveLabel: 'Record payment',
    });
  });

  it('names the form and the person in the title of a form', () => {
    expect(entryDialogOf('complete', FORM, 'Asha Rao')).toMatchObject({
      title: 'Fill in “Bidder profile” for Asha Rao',
      saveLabel: 'Complete step',
    });
  });

  it('names the account’s step', () => {
    expect(entryDialogOf('complete', ACCOUNT, 'Asha Rao').title).toBe(
      'Choose the account of Asha Rao for “Refund account”',
    );
  });

  it('says of a change that it replaces what was given', () => {
    const completed = { ...FORM, state: 'COMPLETED' as const };

    expect(entryDialogOf('change', completed, 'Asha Rao')).toEqual({
      title: 'Change “Bidder profile” of Asha Rao',
      description:
        'What you save replaces what was given. Asha Rao is emailed that it was done for them.',
      saveLabel: 'Save change',
    });
  });

  it('says of a change to a submission that it completes the step without a confirmation', () => {
    const submitted = step({ state: 'SUBMITTED' });

    expect(entryDialogOf('change', submitted, 'Asha Rao').description).toBe(
      'What you save replaces what was given, and the step is completed without a separate confirmation. Asha Rao is emailed that it was done for them.',
    );
  });
});

describe('actQuestionOf', () => {
  it('says of a skip that the step can still be completed, and that the person is emailed', () => {
    expect(actQuestionOf('skip', ACCOUNT, 'Asha Rao')).toEqual({
      title: 'Skip “Refund account” for Asha Rao?',
      description:
        'The step is optional. It can still be completed later, by you or by Asha Rao until its deadline. Asha Rao is emailed that it was skipped for them.',
      confirmLabel: 'Skip step',
      tone: 'default',
    });
  });

  it('says of accepting a winner’s late payment that it can settle the auction', () => {
    expect(actQuestionOf('acceptLate', WINNERS, 'Asha Rao')).toEqual({
      title: 'Accept the payment of Asha Rao?',
      description:
        'The money then counts for “Winning amount”, and the step is completed. If it is the winner’s last mandatory step, the auction is settled.',
      confirmLabel: 'Accept payment',
      tone: 'default',
    });
  });

  it('says nothing of settling for a deposit before the auction', () => {
    expect(actQuestionOf('acceptLate', step(), 'Asha Rao').description).toBe(
      'The money then counts for “Earnest money deposit”, and the step is completed.',
    );
  });

  it('says of declining that the money is refunded and that it is final', () => {
    expect(actQuestionOf('declineLate', WINNERS, 'Asha Rao')).toEqual({
      title: 'Decline the payment of Asha Rao?',
      description:
        'The money becomes a refund due in full at once, and “Winning amount” stays as it is. A declined payment can’t be accepted later.',
      confirmLabel: 'Decline payment',
      tone: 'destructive',
    });
  });
});

describe('a missed deadline', () => {
  const auctionThat = (onMissed: string | null) =>
    ({
      settings: { missedDeadlineAction: onMissed ? { [onMissed]: onMissed } : null },
    }) as unknown as Auction;

  it('asks before the auction is ended, and says that it is final', () => {
    expect(defaultQuestionOf(WINNERS, 'Asha Rao')).toEqual({
      title: 'End this auction as unfulfilled?',
      description:
        'Asha Rao missed “Winning amount”. The award is withdrawn, what was awarded is released, and Asha Rao is emailed. An ended auction is never reopened.',
    });
  });

  it('says that the auction waits where its setup chose that', () => {
    expect(missedTextOf(auctionThat('AWAIT_DECISION'))).toBe(
      'The winner missed this step, and the auction waits for a decision: record the step for them, or end the auction.',
    );
  });

  it('names the step where it is said outside the step’s own card', () => {
    expect(missedTextOf(auctionThat('AWAIT_DECISION'), 'Winning amount')).toBe(
      'The winner missed “Winning amount”, and the auction waits for a decision: record the step for them, or end the auction.',
    );
    expect(missedTextOf(auctionThat('END_AUCTION'), 'Winning amount')).toBe(
      'The winner missed “Winning amount”: the auction ends as unfulfilled.',
    );
  });

  it.each(['END_AUCTION', null])(
    'says that the auction ends where its setup says %s',
    (onMissed) => {
      expect(missedTextOf(auctionThat(onMissed))).toBe(
        'The winner missed this step: the auction ends as unfulfilled.',
      );
    },
  );
});

describe('a payment made outside the platform', () => {
  const TYPED = { reference: '  Cheque 004512 ', paidAt: '2026-12-02T10:30', receiptIds: ['f1'] };

  it('opens empty for a step that is still to pay', () => {
    expect(paymentTypedOf(step(), ZONE)).toEqual({ reference: '', paidAt: '', receiptIds: [] });
  });

  it('opens a change with the payment as it was reported, the time on the auction’s clock', () => {
    const reported = step({
      state: 'SUBMITTED',
      evidence: {
        type: 'OFFLINE_PAYMENT',
        reference: 'UTR 402911837465',
        paidAt: '2026-12-02T05:00:00Z',
        receipts: ['f1', 'f2'],
      },
    });

    expect(paymentTypedOf(reported, ZONE)).toEqual({
      reference: 'UTR 402911837465',
      paidAt: '2026-12-02T10:30',
      receiptIds: ['f1', 'f2'],
    });
  });

  it('opens empty over a step that was paid online', () => {
    const online = step({
      evidence: { type: 'ONLINE_PAYMENT' } as StepDetail['evidence'],
    });

    expect(paymentTypedOf(online, ZONE).reference).toBe('');
  });

  it('is sent with the reference trimmed and the time as an instant of the auction’s zone', () => {
    expect(paymentEntryOf(step(), TYPED, ZONE)).toEqual({
      id: 's1',
      type: 'PRE_AUCTION_PAYMENT_STEP',
      reference: 'Cheque 004512',
      paidAt: '2026-12-02T10:30:00+05:30',
      receiptBlobIds: ['f1'],
    });
  });

  it('is sent as a winner’s payment on a winner’s step', () => {
    expect(paymentEntryOf(WINNERS, TYPED, ZONE)).toMatchObject({
      type: 'POST_AUCTION_PAYMENT_STEP',
    });
  });

  it('has nothing missing once a reference and a time are given', () => {
    expect(paymentProblemsOf(TYPED)).toEqual({});
  });

  it('asks for the reference and the time', () => {
    expect(paymentProblemsOf({ reference: '   ', paidAt: '', receiptIds: [] })).toEqual({
      reference: 'Give the reference of the payment: the cheque, transfer or receipt number.',
      paidAt: 'Say when the payment was made.',
    });
  });

  it('takes a reference of 100 characters and no longer', () => {
    const typed = (length: number) => ({ ...TYPED, reference: 'x'.repeat(length) });

    expect(paymentProblemsOf(typed(100))).toEqual({});
    expect(paymentProblemsOf(typed(101))).toEqual({
      reference: 'A reference has at most 100 characters.',
    });
  });

  it('takes ten receipts and no more', () => {
    const typed = (count: number) => ({
      ...TYPED,
      receiptIds: Array.from({ length: count }, (_, index) => `f${index}`),
    });

    expect(paymentProblemsOf(typed(10))).toEqual({});
    expect(paymentProblemsOf(typed(11))).toEqual({
      receiptBlobIds: 'A payment has at most 10 receipts.',
    });
  });
});

describe('a form and an account', () => {
  const DEFINITIONS = [
    { name: 'company', dataType: { TEXT: 'Text' } },
    { name: 'employees', dataType: { INTEGER: 'Whole Number' } },
  ] as unknown as PropertyDefinition[];

  it('sends a form’s answers without what was left empty or is no question of the form', () => {
    const values = { company: 'Rehan Works', employees: '', stray: 'x' };

    expect(formEntryOf(FORM, DEFINITIONS, values)).toEqual({
      id: 's1',
      type: 'PARTICIPATION_FORM_STEP',
      answers: { company: 'Rehan Works' },
    });
  });

  it('sends the account that was chosen', () => {
    expect(accountEntryOf(ACCOUNT, 'bank-1')).toEqual({
      id: 's1',
      type: 'BANK_DETAIL_FORM_STEP',
      bankDetailId: 'bank-1',
    });
  });
});

describe('actRefusalOf', () => {
  type Violation = { field: string | null; message: string };
  const refused = (status: number, code: string, detail: string, violations: Violation[] = []) =>
    new ApiProblem({ status, code, title: 'x', detail, violations });

  it('puts a refused answer at the question it is about', () => {
    const problem = refused(400, 'validation-exception', 'Some details are missing', [
      { field: 'employees', message: 'must be a Whole Number' },
    ]);

    expect(actRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'fields',
      fields: { employees: 'must be a Whole Number' },
      text: null,
    });
  });

  it('puts a refused payment at its reference and its time', () => {
    const problem = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        { field: 'reference', message: 'The reference of the payment is required' },
        { field: 'paidAt', message: 'The time paid must not be in the future' },
      ],
    );

    expect(actRefusalOf(problem, 'Asha Rao')).toMatchObject({
      kind: 'fields',
      fields: {
        reference: 'The reference of the payment is required',
        paidAt: 'The time paid must not be in the future',
      },
    });
  });

  it('says of a form without an answer that one is needed, in its own words', () => {
    const problem = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [{ field: 'answers', message: 'must not be empty' }],
    );

    expect(actRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'fields',
      fields: {},
      text: 'Give at least one answer.',
    });
  });

  it('says a payment that waits for earlier steps in the backend’s sentence, in the dialog', () => {
    const problem = refused(
      409,
      'payment-awaits-earlier-steps',
      'Complete Bidder profile before making this payment',
    );

    expect(actRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'blocked',
      text: 'Complete Bidder profile before making this payment',
    });
  });

  it('words a receipt that is gone, which the backend only calls "File not found"', () => {
    expect(actRefusalOf(refused(404, 'blob-not-found', 'File not found'), 'Asha Rao')).toEqual({
      kind: 'blocked',
      text: 'A receipt or a file of this entry is no longer among the step’s files. Remove it and upload it again.',
    });
  });

  it('words an account that is no longer the participant’s', () => {
    const problem = refused(404, 'bank-detail-not-found', 'Bank detail not found');

    expect(actRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'blocked',
      text: 'This account is no longer one of Asha Rao’s accounts. Choose another.',
    });
  });

  it.each([
    ['workflow-step-already-completed', 'This step is already completed'],
    [
      'workflow-step-already-submitted',
      'This step is submitted and waits for the Auctioneer: change it instead',
    ],
    ['workflow-step-not-completed', 'This step is not completed yet'],
    ['workflow-step-already-skipped', 'This step is already skipped'],
    ['mandatory-step-not-skippable', "Earnest money deposit is mandatory and can't be skipped"],
    ['step-participant-only', "Terms and Conditions is the participant's own to do"],
    ['online-payment-not-changeable', 'A step paid online is not changed'],
    [
      'step-has-no-late-payment',
      'The step holds no late or duplicate payment to accept or decline',
    ],
    ['late-payment-declined', 'The late payment was declined'],
    ['late-payment-already-due-back', 'The payment is a refund due already'],
    [
      'settlement-deadline-not-passed',
      'Winning amount can still be completed until 26 Dec, 2026 3:05PM IST',
    ],
    ['settlement-step-not-missed', 'Winning amount is Submitted'],
    ['auction-already-unfulfilled', 'Auction is already unfulfilled'],
    [
      'auction-default-not-allowed',
      'Only an Awarded Auction can end unfulfilled, currently it is Settled',
    ],
    ['auction-entry-closed', 'Entry to this auction has closed'],
  ])('says %s in the backend’s sentence: the step is no longer as it was shown', (code, detail) => {
    expect(actRefusalOf(refused(409, code, detail), 'Asha Rao')).toEqual({
      kind: 'moved',
      text: detail,
    });
  });

  it('words a step that is gone', () => {
    const problem = refused(404, 'workflow-step-not-found', 'Workflow step not found');

    expect(actRefusalOf(problem, 'Asha Rao')).toEqual({
      kind: 'moved',
      text: 'This step is no longer one of Asha Rao’s steps.',
    });
  });

  it('leaves a missing permission and an unexpected failure to the app', () => {
    const denied = refused(403, 'authorization-denied-exception', 'Access Denied');

    expect(actRefusalOf(denied, 'Asha Rao')).toBeNull();
    expect(actRefusalOf(new Error('boom'), 'Asha Rao')).toBeNull();
  });
});

describe('refusalInOneSentence', () => {
  it('is the sentence of a refusal that has one', () => {
    expect(refusalInOneSentence({ kind: 'blocked', text: 'Complete the form first' })).toBe(
      'Complete the form first',
    );
  });

  it('says what was refused at fields no dialog draws', () => {
    expect(
      refusalInOneSentence({
        kind: 'fields',
        fields: { bankDetailId: 'Choose an account.' },
        text: null,
      }),
    ).toBe('Choose an account.');
    expect(
      refusalInOneSentence({
        kind: 'fields',
        fields: { reference: 'Too long.' },
        text: 'Give at least one answer.',
      }),
    ).toBe('Give at least one answer. Too long.');
  });

  it('is null when nothing was said', () => {
    expect(refusalInOneSentence({ kind: 'fields', fields: {}, text: null })).toBeNull();
  });
});
