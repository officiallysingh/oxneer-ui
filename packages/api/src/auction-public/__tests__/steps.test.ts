/** The caller's work on their own steps, against answers recorded from the backend. */
import { fieldOf, isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { getOwnParticipant } from '../participant';
import { deleteFile, fileContentAddress, getFile, listFiles, uploadFile } from '../../files';
import {
  changeOwnStep,
  completeOwnStep,
  filesOfOwnStep,
  getOwnPaymentDue,
  getOwnStepForm,
  skipOwnStep,
} from '../steps';
import { publicAnswer, publicClientAnswering } from './recorded';

const AUCTION = '6650f1c2a8b4e93d2c1f0a11';
const STEP = '6650f1c2a8b4e93d2c1f0d01';
const TERMS = { id: STEP, type: 'TNC_FORM_STEP' } as const;
const FORM = { id: STEP, type: 'FORM_STEP', answers: { company: 'Acme', staff: 4 } } as const;

async function problemOf(call: Promise<unknown>) {
  const problem = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!isApiProblem(problem)) throw new Error('The call was to be refused with a problem.');
  return problem;
}

describe('completing a step', () => {
  test('posts the step as its kind asks, and answers nothing to show', async () => {
    const { api, backend } = publicClientAnswering('step-complete-200.json');

    await expect(completeOwnStep(api, AUCTION, TERMS)).resolves.toBeUndefined();

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/participants/me/workflow`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual(TERMS);
  });

  test('sends a form’s answers nested as the form defines them', async () => {
    const { api, backend } = publicClientAnswering('step-complete-200-submitted.json');
    const answers = { occupation: 'Trader', company: { name: 'Acme', size: 40 }, phones: ['1'] };

    await completeOwnStep(api, AUCTION, { id: STEP, type: 'PARTICIPATION_FORM_STEP', answers });

    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      id: STEP,
      type: 'PARTICIPATION_FORM_STEP',
      answers,
    });
  });

  test.each([
    ['step-complete-409-already-completed.json', 'workflow-step-already-completed'],
    ['step-complete-409-already-submitted.json', 'workflow-step-already-submitted'],
    ['step-complete-409-payment-awaits.json', 'payment-awaits-earlier-steps'],
  ])('is refused with a code of its own (%s)', async (file, code) => {
    const problem = await problemOf(
      completeOwnStep(publicClientAnswering(file).api, AUCTION, TERMS),
    );

    expect(problem.status).toBe(409);
    expect(problem.code).toBe(code);
  });

  test('a payment that waits names the steps to do first in its detail', async () => {
    const { api } = publicClientAnswering('step-complete-409-payment-awaits.json');

    const problem = await problemOf(completeOwnStep(api, AUCTION, TERMS));

    expect(problem.detail).toBe(
      'Complete Terms and Conditions, Who is bidding before making this payment',
    );
  });

  test('answers that break the form come back one violation for each field, at its path', async () => {
    const { api } = publicClientAnswering('step-complete-400-form-violations.json');

    const problem = await problemOf(completeOwnStep(api, AUCTION, FORM));

    expect(problem.status).toBe(400);
    expect(problem.code).toBe('validation-exception');
    expect(problem.violations.map((violation) => violation.field)).toEqual(['other', 'staff']);
    expect(problem.violations[1]!.message).toContain('must be a Whole Number');
    // The path is read from the violation's code, the only place the backend names it.
    const recorded = publicAnswer('step-complete-400-form-violations.json').body as {
      violations: { code: string; message: string }[];
    };
    expect(fieldOf(recorded.violations[1]!)).toBe('staff');
  });
});

describe('changing a step', () => {
  test('patches the step', async () => {
    const { api, backend } = publicClientAnswering('step-change-200.json');

    await expect(changeOwnStep(api, AUCTION, FORM)).resolves.toBeUndefined();

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/participants/me/workflow`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual(FORM);
  });

  test.each([
    ['step-change-409-not-completed.json', 'workflow-step-not-completed'],
    ['step-change-409-terms.json', 'tnc-acceptance-not-changeable'],
  ])('is refused with a code of its own (%s)', async (file, code) => {
    const problem = await problemOf(changeOwnStep(publicClientAnswering(file).api, AUCTION, FORM));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe(code);
  });
});

describe('skipping a step', () => {
  test('posts to the step’s own address, with no body', async () => {
    const { api, backend } = publicClientAnswering('step-skip-200.json');

    await expect(skipOwnStep(api, AUCTION, STEP)).resolves.toBeUndefined();

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(
      `/api/v1/auctions/${AUCTION}/participants/me/workflow/${STEP}/skip`,
    );
    expect(backend.onlyCall.body).toBe('');
  });

  test.each([
    ['step-skip-409-mandatory.json', 'mandatory-step-not-skippable'],
    ['step-skip-409-already-skipped.json', 'workflow-step-already-skipped'],
  ])('is refused with a code of its own (%s)', async (file, code) => {
    const problem = await problemOf(skipOwnStep(publicClientAnswering(file).api, AUCTION, STEP));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe(code);
  });
});

describe('the caller’s record as their steps move', () => {
  const statesIn = async (file: string) => {
    const record = await getOwnParticipant(publicClientAnswering(file).api, AUCTION);
    return record!.stepProgress!.map((progress) => nameOf(progress.state));
  };

  test('opens every step before the auction as pending at the join', async () => {
    expect(await statesIn('own-participant-200-steps-all-pending.json')).toEqual([
      'PENDING',
      'PENDING',
      'PENDING',
      'PENDING',
      'PENDING',
    ]);
  });

  test('a form the auctioneer approves waits as submitted; a rejection carries its reason', async () => {
    expect(await statesIn('own-participant-200-steps-submitted.json')).toEqual([
      'COMPLETED',
      'SUBMITTED',
      'COMPLETED',
      'SKIPPED',
      'PENDING',
    ]);

    const { api } = publicClientAnswering('own-participant-200-steps-rejected.json');
    const rejected = (await getOwnParticipant(api, AUCTION))!.stepProgress![1]!;
    expect(nameOf(rejected.state)).toBe('REJECTED');
    expect(rejected.rejectionReason).toBe('Please give your company’s registration number');
  });

  test('a payment reported is submitted; one the auctioneer recorded is marked as theirs', async () => {
    expect((await statesIn('own-participant-200-steps-payment-reported.json'))[4]).toBe(
      'SUBMITTED',
    );

    const { api } = publicClientAnswering('own-participant-200-steps-done-for-them.json');
    const payment = (await getOwnParticipant(api, AUCTION))!.stepProgress![4]!;
    expect(nameOf(payment.state)).toBe('COMPLETED');
    expect(payment.doneOnBehalfAt).toEqual(expect.any(String));
    expect(payment.evidence).toMatchObject({ type: 'OFFLINE_PAYMENT', reference: 'Cheque 004512' });
    // What the participant did themselves carries no such mark.
    const terms = (await getOwnParticipant(
      publicClientAnswering('own-participant-200-steps-done-for-them.json').api,
      AUCTION,
    ))!.stepProgress![0]!;
    expect(terms.doneOnBehalfAt).toBeUndefined();
  });
});

describe('the answers of a form step', () => {
  const FORM_ADDRESS = `/api/v1/auctions/${AUCTION}/participants/me/workflow/${STEP}/form`;

  test('before the first answer the form is named and its values are empty', async () => {
    const { api, backend } = publicClientAnswering('step-form-200-empty.json');

    const form = await getOwnStepForm(api, AUCTION, STEP);

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe(FORM_ADDRESS);
    expect(form.typeId).toEqual(expect.any(String));
    expect(form.revision).toBe(1);
    expect(form.values).toEqual({});
  });

  test('the answers come back nested as they were sent: a group, a list, a file by its id', async () => {
    const { api } = publicClientAnswering('step-form-200-answered.json');

    const { values } = await getOwnStepForm(api, AUCTION, STEP);

    expect(values).toEqual({
      occupation: 'Trader',
      sector: 'TRADE',
      company: { name: 'Acme', size: 40 },
      brands: ['Acme', 'Bolt'],
      licence: expect.any(String),
    });
  });

  test('what the auctioneer entered in the caller’s place is read the same way', async () => {
    const { api } = publicClientAnswering(
      'step-form-200-entered-for-them.json',
      'own-participant-200-form-entered-for-them.json',
    );

    const { values } = await getOwnStepForm(api, AUCTION, STEP);
    const record = await getOwnParticipant(api, AUCTION);

    expect(values).toEqual({ occupation: 'Broker', company: { name: 'Bolt' } });
    const entered = record?.stepProgress?.find((progress) => progress.doneOnBehalfAt);
    expect(nameOf(entered!.state)).toBe('COMPLETED');
    expect(entered!.evidence).toMatchObject({ type: 'FORM_ANSWERS' });
  });

  test('someone without a record in the auction is refused', async () => {
    const { api } = publicClientAnswering('step-form-404-not-joined.json');

    const problem = await problemOf(getOwnStepForm(api, AUCTION, STEP));

    expect(problem.status).toBe(404);
    expect(problem.code).toBe('participant-not-found');
  });

  test('a step that is no form has none', async () => {
    const { api } = publicClientAnswering('step-form-409-no-form.json');

    const problem = await problemOf(getOwnStepForm(api, AUCTION, STEP));

    expect(problem.code).toBe('step-has-no-form');
    expect(problem.detail).toBe('Terms and Conditions is not a form step');
  });

  test('every broken answer is a violation at its field, inside a group too', async () => {
    const { api } = publicClientAnswering('step-complete-400-form-violations-nested.json');

    const problem = await problemOf(completeOwnStep(api, AUCTION, FORM));

    expect(problem.violations.map((violation) => [violation.field, violation.message])).toEqual([
      ['occupation', 'Enter your occupation'],
      ['sector', 'Choose a sector'],
      ['company.name', 'Enter the company name'],
      ['company.size', expect.stringContaining('must be a Whole Number')],
    ]);
  });

  test('a form sent with no answer at all is refused, with no field named', async () => {
    const { api } = publicClientAnswering('step-complete-400-empty-answers.json');

    const problem = await problemOf(completeOwnStep(api, AUCTION, { ...FORM, answers: {} }));

    expect(problem.code).toBe('method-argument-not-valid-exception');
    expect(problem.detail).toBe('Request validation failed');
  });

  test('a change of a form the auctioneer approved waits for them again', async () => {
    const { api } = publicClientAnswering(
      'step-change-200-approved-form.json',
      'own-participant-200-approved-form-changed.json',
    );

    await changeOwnStep(api, AUCTION, FORM);
    const record = await getOwnParticipant(api, AUCTION);

    expect(record?.stepProgress?.map((progress) => nameOf(progress.state))).toContain('SUBMITTED');
    expect(record?.stepProgress?.map((progress) => nameOf(progress.state))).not.toContain(
      'COMPLETED',
    );
  });
});

describe('the files of a step', () => {
  const place = filesOfOwnStep(AUCTION, STEP);
  const FILES = `/api/v1/auctions/${AUCTION}/participants/me/workflow/${STEP}/blobs`;
  const licence = () => new File(['%PDF-1.4'], 'licence.pdf', { type: 'application/pdf' });

  test('are kept at the step’s own address', () => {
    expect(place.address).toBe(FILES);
    expect(fileContentAddress(place, 'f1')).toBe(`${FILES}/f1/download`);
  });

  test('a file is uploaded there, and its id comes back for the step to name', async () => {
    const { api, backend } = publicClientAnswering('step-file-upload-201.json');

    const uploaded = await uploadFile(api, place, licence());

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(FILES);
    expect(uploaded.id).toEqual(expect.any(String));
  });

  test('the uploads of the step are listed, each as the backend read it', async () => {
    const { api, backend } = publicClientAnswering('step-files-200.json');

    const files = await listFiles(api, place);

    expect(backend.onlyCall.path).toBe(FILES);
    expect(files.map((file) => file.fileName)).toEqual(['licence.pdf', 'old-licence.pdf']);
    expect(files.every((file) => file.classifier === 'FORM_FILE')).toBe(true);
  });

  test('a step without uploads lists none', async () => {
    const { api } = publicClientAnswering('step-files-200-empty.json');

    await expect(listFiles(api, place)).resolves.toEqual([]);
  });

  test('one file is read by its id', async () => {
    const { api, backend } = publicClientAnswering('step-file-200.json');

    const file = await getFile(api, place, 'f1');

    expect(backend.onlyCall.path).toBe(`${FILES}/f1`);
    expect(file).toMatchObject({ fileName: 'licence.pdf', type: 'DOCUMENT', size: '77B' });
  });

  test('a file of another participant is not found', async () => {
    const { api } = publicClientAnswering('step-file-404-another-participants.json');

    const problem = await problemOf(getFile(api, place, 'f1'));

    expect(problem.code).toBe('blob-not-found');
  });

  test('an upload no submission names can be deleted', async () => {
    const { api, backend } = publicClientAnswering('step-file-delete-200.json');

    await deleteFile(api, place, 'f1');

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`${FILES}/f1`);
  });

  test('a file the step was submitted with stays on its record', async () => {
    const { api } = publicClientAnswering('step-file-delete-409-submitted.json');

    const problem = await problemOf(deleteFile(api, place, 'f1'));

    expect(problem.code).toBe('step-file-delete-submitted');
    expect(problem.detail).toContain('stays on its record');
  });

  test('a file that is none of the accepted kinds is refused, whatever it is named', async () => {
    const { api } = publicClientAnswering('step-file-upload-415.json');

    const problem = await problemOf(uploadFile(api, place, licence()));

    expect(problem.status).toBe(415);
    expect(problem.code).toBe('blob-media-type-not-allowed');
  });

  test('a step that is neither a form nor a payment takes no file', async () => {
    const { api } = publicClientAnswering('step-file-upload-409-no-files.json');

    const problem = await problemOf(uploadFile(api, place, licence()));

    expect(problem.code).toBe('step-has-no-files');
  });
});

describe('the bank details step', () => {
  const BANK = { id: STEP, type: 'BANK_DETAIL_FORM_STEP', bankDetailId: 'account-1' } as const;

  test('is completed with one of the caller’s own bank accounts, by its id', async () => {
    const { api, backend } = publicClientAnswering('step-complete-200.json');

    await completeOwnStep(api, AUCTION, BANK);

    expect(JSON.parse(backend.onlyCall.body)).toEqual(BANK);
  });

  test('the record then keeps a copy of the account, with its whole number', async () => {
    const { api } = publicClientAnswering('own-participant-200-bank-account-given.json');

    const record = await getOwnParticipant(api, AUCTION);

    expect(record?.bankDetail).toEqual({
      id: expect.any(String),
      bankName: 'AU Small Finance Bank',
      ifscCode: 'AUBL0001234',
      accountNo: '50100012341234',
    });
  });

  test('an edit of the account in the profile does not reach the copy until the step is saved again', async () => {
    const { api } = publicClientAnswering(
      'own-participant-200-bank-account-edited-in-profile.json',
      'step-change-200.json',
      'own-participant-200-bank-account-saved-again.json',
    );

    const before = await getOwnParticipant(api, AUCTION);
    await changeOwnStep(api, AUCTION, { ...BANK, bankDetailId: before!.bankDetail!.id });
    const after = await getOwnParticipant(api, AUCTION);

    expect(before?.bankDetail?.accountNo).toBe('60200098765432');
    expect(after?.bankDetail?.accountNo).toBe('60200000001111');
    expect(after?.bankDetail?.id).toBe(before?.bankDetail?.id);
  });

  test('without an account it is refused at `bankDetailId`', async () => {
    const { api } = publicClientAnswering('step-complete-400-no-bank-account.json');

    const problem = await problemOf(
      completeOwnStep(api, AUCTION, { id: STEP, type: 'BANK_DETAIL_FORM_STEP' } as never),
    );

    expect(problem.status).toBe(400);
    expect(problem.violations.map((violation) => violation.field)).toEqual(['bankDetailId']);
  });

  test('an account of somebody else is not found', async () => {
    const { api } = publicClientAnswering('step-complete-404-bank-account-of-another.json');

    const problem = await problemOf(completeOwnStep(api, AUCTION, BANK));

    expect(problem.status).toBe(404);
    expect(problem.code).toBe('bank-detail-not-found');
  });

  test('an account removed from the profile cannot be given again', async () => {
    const { api } = publicClientAnswering('step-change-404-bank-account-removed.json');

    const problem = await problemOf(changeOwnStep(api, AUCTION, BANK));

    expect(problem.code).toBe('bank-detail-not-found');
    expect(problem.detail).toBe('Bank detail not found');
  });
});

describe('what a payment step asks to pay', () => {
  const DUE = `/api/v1/auctions/${AUCTION}/participants/me/workflow/${STEP}/payment`;
  const detailsOf = (due: Awaited<ReturnType<typeof getOwnPaymentDue>>) =>
    due.evaluation?.details as Record<string, unknown>;

  test('an online payment: the sum, and each head with its amount and refund terms as texts', async () => {
    const { api, backend } = publicClientAnswering('payment-due-200-online.json');

    const due = await getOwnPaymentDue(api, AUCTION, STEP);

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe(DUE);
    expect(due).toMatchObject({
      amount: 818,
      currency: 'INR',
      payOffline: false,
      payableLate: false,
    });
    expect(detailsOf(due).EMD).toEqual({
      description: 'Returned to who does not win',
      type: 'Deposit',
      amount: '₹500.00',
      terms:
        "Returned if you don't win or the auction doesn't go ahead. Counted towards the price if you win. Kept (forfeited) if you win but don't complete the purchase.",
    });
    expect(detailsOf(due).GST).toMatchObject({
      amount: '₹18.00',
      terms: 'Returned or kept with Participation fee.',
    });
    // The deadline stands among the heads, as a text (BF-40-09).
    expect(detailsOf(due).deadline).toEqual(expect.any(String));
  });

  test('a payment made outside the platform says so', async () => {
    const { api } = publicClientAnswering('payment-due-200-offline.json');

    const due = await getOwnPaymentDue(api, AUCTION, STEP);

    expect(due).toMatchObject({ amount: 250, payOffline: true });
    expect(due.payment ?? null).toBeNull();
  });

  test('the winner’s payment is a share of the winning price, in money', async () => {
    const { api } = publicClientAnswering('payment-due-200-winner.json');

    const due = await getOwnPaymentDue(api, AUCTION, STEP);

    expect(due.amount).toBe(10200);
    expect(detailsOf(due)['Winning amount']).toMatchObject({ type: 'Price', amount: '₹10200.00' });
  });

  test('after the award the deposits counted towards the price are taken off: the sum is what is left', async () => {
    const { api } = publicClientAnswering('payment-due-200-credited.json');

    const due = await getOwnPaymentDue(api, AUCTION, STEP);

    // The price of 10,100 less the deposit of 500. `result` stays the whole of the heads.
    expect(due.amount).toBe(9600);
    expect(due.evaluation?.result).toBe(10100);
    expect(detailsOf(due)).toMatchObject({ credited: '₹500.00', payable: '₹9600.00' });
  });

  test.each([
    [
      'someone without a record in the auction',
      'payment-due-404-not-joined.json',
      'participant-not-found',
    ],
    [
      'a step after the auction before the award',
      'payment-due-404-step-not-opened.json',
      'workflow-step-not-found',
    ],
    ['a step that is no payment', 'payment-due-409-no-payment.json', 'step-has-no-payment'],
  ])('%s is refused', async (_who, answer, code) => {
    const { api } = publicClientAnswering(answer);

    const problem = await problemOf(getOwnPaymentDue(api, AUCTION, STEP));

    expect(problem.code).toBe(code);
  });
});
