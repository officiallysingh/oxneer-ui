/**
 * Acting for a participant on a step, against the answers recorded from the backend: what is
 * sent for each kind of step, and each refusal by its code.
 */
import { isApiProblem, type ApiProblem } from '../../problem';
import {
  acceptLatePayment,
  changeStepFor,
  completeStepFor,
  declareDefault,
  declineLatePayment,
  skipStepFor,
  type StepEntry,
} from '../participant-acting';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f8a3a847646b18de606c4';
const PARTICIPANT = '6b2f8a3b847646b18de606ea';
const STEP = '6b2f8a3b847646b18de606da';
const WORKFLOW = `/api/v1/auctions/${AUCTION}/participants/${PARTICIPANT}/workflow`;

const FORM: StepEntry = {
  id: STEP,
  type: 'PARTICIPATION_FORM_STEP',
  answers: { company: 'Rehan Works', employees: 7 },
};
const PAYMENT: StepEntry = {
  id: STEP,
  type: 'PRE_AUCTION_PAYMENT_STEP',
  reference: 'Cheque 004512',
  paidAt: '2026-12-26T09:33:22.678Z',
  receiptBlobIds: ['6b2f8a3c847646b18de60724'],
};
const BANK: StepEntry = {
  id: STEP,
  type: 'BANK_DETAIL_FORM_STEP',
  bankDetailId: '6b2f8a3b847646b18de60701',
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const refusal: unknown = await call.then(
    () => null,
    (problem: unknown) => problem,
  );
  if (!isApiProblem(refusal)) throw new Error('The call was not refused.');
  return refusal;
}

describe('completing a step for a participant', () => {
  test('sends a form’s answers as a POST to the participant’s workflow', async () => {
    const { api, backend } = adminClientAnswering('step-complete-200-form.json');

    await completeStepFor(api, AUCTION, PARTICIPANT, FORM);

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: WORKFLOW });
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual(FORM);
  });

  test('sends a payment made outside the platform with its reference, time and receipts', async () => {
    const { api, backend } = adminClientAnswering('step-complete-200-payment.json');

    await completeStepFor(api, AUCTION, PARTICIPANT, PAYMENT);

    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual(PAYMENT);
  });

  test('a refused answer names the form’s property it is about', async () => {
    const { api } = adminClientAnswering('step-complete-400-answers.json');

    const refusal = await refusalOf(completeStepFor(api, AUCTION, PARTICIPANT, FORM));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      {
        field: 'employees',
        message:
          "Property 'Employees' at path: 'employees' must be a Whole Number (-2B to 2B), but found as 'many'",
      },
    ]);
  });

  test('a form without answers is refused at `answers`', async () => {
    const { api } = adminClientAnswering('step-complete-400-no-answers.json');

    const refusal = await refusalOf(completeStepFor(api, AUCTION, PARTICIPANT, FORM));

    expect(refusal.violations).toEqual([{ field: 'answers', message: 'must not be empty' }]);
  });

  test('a payment without reference and time is refused at both fields', async () => {
    const { api } = adminClientAnswering('step-complete-400-no-reference.json');

    const refusal = await refusalOf(completeStepFor(api, AUCTION, PARTICIPANT, PAYMENT));

    expect(refusal.violations).toEqual([
      {
        field: 'reference',
        message:
          'The reference of the payment (the cheque, transfer or receipt number) is required',
      },
      { field: 'paidAt', message: 'The time paid is required' },
    ]);
  });

  test('a payment said to be made in the future is refused at its time', async () => {
    const { api } = adminClientAnswering('step-complete-400-paid-in-future.json');

    const refusal = await refusalOf(completeStepFor(api, AUCTION, PARTICIPANT, PAYMENT));

    expect(refusal.violations).toEqual([
      { field: 'paidAt', message: 'The time paid must not be in the future' },
    ]);
  });

  test.each([
    ['step-complete-403.json', 403, 'authorization-denied-exception', 'Access Denied'],
    [
      'step-complete-403-participant-only.json',
      403,
      'step-participant-only',
      "Terms and Conditions is the participant's own to do: it can't be completed, changed or skipped for them",
    ],
    ['step-complete-404-receipt.json', 404, 'blob-not-found', 'File not found'],
    ['step-complete-404-bank.json', 404, 'bank-detail-not-found', 'Bank detail not found'],
    [
      'step-complete-409-awaits-earlier.json',
      409,
      'payment-awaits-earlier-steps',
      'Complete Bidder profile before making this payment',
    ],
    [
      'step-complete-409-already-completed.json',
      409,
      'workflow-step-already-completed',
      'This step is already completed',
    ],
    [
      'step-complete-409-already-submitted.json',
      409,
      'workflow-step-already-submitted',
      'This step is submitted and waits for the Auctioneer: change it instead',
    ],
  ])('is refused as recorded in %s', async (recorded, status, code, detail) => {
    const { api } = adminClientAnswering(recorded);

    const refusal = await refusalOf(completeStepFor(api, AUCTION, PARTICIPANT, PAYMENT));

    expect(refusal).toMatchObject({ status, code, detail });
  });
});

describe('changing a step for a participant', () => {
  test.each([
    ['step-change-200-form.json', FORM],
    ['step-change-200-payment.json', PAYMENT],
    ['step-change-200-bank.json', BANK],
  ])('is a PATCH to the participant’s workflow (%s)', async (recorded, entry) => {
    const { api, backend } = adminClientAnswering(recorded);

    await changeStepFor(api, AUCTION, PARTICIPANT, entry);

    expect(backend.onlyCall).toMatchObject({ method: 'PATCH', path: WORKFLOW });
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual(entry);
  });

  test('a payment is refused while a mandatory step before it is still to do', async () => {
    const { api } = adminClientAnswering('step-change-409-awaits-earlier.json');

    const refusal = await refusalOf(changeStepFor(api, AUCTION, PARTICIPANT, PAYMENT));

    expect(refusal).toMatchObject({ status: 409, code: 'payment-awaits-earlier-steps' });
  });

  test('a step with nothing given yet is refused: it is completed, not changed', async () => {
    const { api } = adminClientAnswering('step-change-409-not-done.json');

    const refusal = await refusalOf(changeStepFor(api, AUCTION, PARTICIPANT, PAYMENT));

    expect(refusal).toMatchObject({
      status: 409,
      code: 'workflow-step-not-completed',
      detail: 'This step is not completed yet',
    });
  });
});

describe('skipping a step for a participant', () => {
  test('is a POST to the step’s skip address, without a body', async () => {
    const { api, backend } = adminClientAnswering('step-skip-200.json');

    await skipStepFor(api, AUCTION, PARTICIPANT, STEP);

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: `${WORKFLOW}/${STEP}/skip` });
    expect(backend.onlyCall.body).toBeFalsy();
  });

  test.each([
    [
      'step-skip-409-mandatory.json',
      'mandatory-step-not-skippable',
      "Earnest money deposit is mandatory and can't be skipped",
    ],
    [
      'step-skip-409-already-skipped.json',
      'workflow-step-already-skipped',
      'This step is already skipped',
    ],
  ])('is refused as recorded in %s', async (recorded, code, detail) => {
    const { api } = adminClientAnswering(recorded);

    const refusal = await refusalOf(skipStepFor(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 409, code, detail });
  });
});

describe('money that came late', () => {
  test('accepting it is refused on a step that holds none', async () => {
    const { api, backend } = adminClientAnswering('late-payment-accept-409-none.json');

    const refusal = await refusalOf(acceptLatePayment(api, AUCTION, PARTICIPANT, STEP));

    expect(backend.onlyCall).toMatchObject({
      method: 'POST',
      path: `${WORKFLOW}/${STEP}/accept-late-payment`,
    });
    expect(refusal).toMatchObject({
      status: 409,
      code: 'step-has-no-late-payment',
      detail: 'The step holds no late or duplicate payment to accept or decline',
    });
  });

  test('declining it is refused on a step that holds none', async () => {
    const { api, backend } = adminClientAnswering('late-payment-decline-409-none.json');

    const refusal = await refusalOf(declineLatePayment(api, AUCTION, PARTICIPANT, STEP));

    expect(backend.onlyCall).toMatchObject({
      method: 'POST',
      path: `${WORKFLOW}/${STEP}/decline-late-payment`,
    });
    expect(refusal).toMatchObject({ status: 409, code: 'step-has-no-late-payment' });
  });
});

describe('declaring a default', () => {
  test('is a POST to the step’s declare-default address, without a body', async () => {
    const { api, backend } = adminClientAnswering('declare-default-200.json');

    await declareDefault(api, AUCTION, PARTICIPANT, STEP);

    expect(backend.onlyCall).toMatchObject({
      method: 'POST',
      path: `${WORKFLOW}/${STEP}/declare-default`,
    });
    expect(backend.onlyCall.body).toBeFalsy();
  });

  test.each([
    [
      'declare-default-409-not-due.json',
      'settlement-deadline-not-passed',
      'Winning amount can still be completed until 26 Dec, 2026 3:05PM IST',
    ],
    [
      'declare-default-409-already.json',
      'auction-already-unfulfilled',
      'Auction is already unfulfilled',
    ],
    [
      'declare-default-409-not-a-winners-step.json',
      'default-needs-settlement-step',
      "Earnest money deposit is not a step of an award to this participant: only a winner's post-auction step can be missed",
    ],
    [
      'declare-default-409-settled.json',
      'auction-default-not-allowed',
      'Only an Awarded Auction can end unfulfilled, currently it is Settled',
    ],
  ])('is refused as recorded in %s', async (recorded, code, detail) => {
    const { api } = adminClientAnswering(recorded);

    const refusal = await refusalOf(declareDefault(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 409, code, detail });
  });

  test('is refused to who may not award', async () => {
    const { api } = adminClientAnswering('declare-default-403.json');

    const refusal = await refusalOf(declareDefault(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 403, code: 'authorization-denied-exception' });
  });
});
