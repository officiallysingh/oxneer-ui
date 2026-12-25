import type { Auction, WorkflowStep } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';

/** A refused property as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});
import {
  heldKindsOf,
  kindsStillToAdd,
  newStepDraft,
  savedStepsOf,
  stepDraftOf,
  stepDraftProblemsOf,
  stepInputOf,
  stepLine,
  stepProblemsOf,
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
    ]);
    expect(kindsStillToAdd(['TNC_FORM_STEP'])).toEqual([
      'PARTICIPATION_FORM_STEP',
      'FORM_STEP',
      'BANK_DETAIL_FORM_STEP',
    ]);
    // A custom form can be asked for any number of times.
    expect(
      kindsStillToAdd([
        'BANK_DETAIL_FORM_STEP',
        'TNC_FORM_STEP',
        'PARTICIPATION_FORM_STEP',
        'FORM_STEP',
      ]),
    ).toEqual(['FORM_STEP']);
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
        },
      },
    ]);
    expect(savedStepsOf(held, 'POST_AUCTION').map((step) => step.id)).toEqual(['s9']);
  });

  test('of a kind the screen has no editor for yet carry no draft', () => {
    expect(savedStepsOf(held, 'POST_AUCTION')[0]?.draft).toBeNull();
    expect(
      stepDraftOf({ id: 's5', type: { PRE_AUCTION_PAYMENT_STEP: 'x' } } as unknown as WorkflowStep),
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
