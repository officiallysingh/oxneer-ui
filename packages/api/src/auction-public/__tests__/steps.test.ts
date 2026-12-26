/** The caller's work on their own steps, against answers recorded from the backend. */
import { fieldOf, isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { getOwnParticipant } from '../participant';
import { changeOwnStep, completeOwnStep, skipOwnStep } from '../steps';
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
