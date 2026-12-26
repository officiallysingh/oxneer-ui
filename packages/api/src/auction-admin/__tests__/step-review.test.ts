/**
 * Confirming and rejecting what a participant submitted on a step, against the answers recorded
 * from the backend: what is sent, and each refusal by its code.
 */
import { isApiProblem, type ApiProblem } from '../../problem';
import { confirmStep, rejectStep } from '../participant-steps';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f86a0847646b18de5d722';
const PARTICIPANT = '6b2f86a0847646b18de5d747';
const STEP = '6b2f86a0847646b18de5d738';
const STEP_ADDRESS = `/api/v1/auctions/${AUCTION}/participants/${PARTICIPANT}/workflow/${STEP}`;

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const refusal: unknown = await call.then(
    () => null,
    (problem: unknown) => problem,
  );
  if (!isApiProblem(refusal)) throw new Error('The call was not refused.');
  return refusal;
}

describe('confirming a submission', () => {
  test('is a POST to the step’s confirm address, without a body', async () => {
    const { api, backend } = adminClientAnswering('step-confirm-200.json');

    await confirmStep(api, AUCTION, PARTICIPANT, STEP);

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: `${STEP_ADDRESS}/confirm` });
    expect(backend.onlyCall.body).toBeFalsy();
  });

  test('is refused for a step that is no longer submitted, with the state it has now', async () => {
    const { api } = adminClientAnswering('step-confirm-409-not-submitted.json');

    const refusal = await refusalOf(confirmStep(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 409, code: 'step-review-needs-submission' });
    expect(refusal.detail).toBe(
      'Only a submitted step is confirmed or rejected, and this one is Completed',
    );
  });

  test('is refused for someone who has not accepted their invitation', async () => {
    const { api } = adminClientAnswering('step-confirm-409-not-taking-part.json');

    const refusal = await refusalOf(confirmStep(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 409, code: 'step-participant-not-taking-part' });
    expect(refusal.detail).toContain('(invitation: Invited)');
  });

  test('is refused for a step before the auction once the auction is over', async () => {
    const { api } = adminClientAnswering('step-confirm-409-auction-over.json');

    const refusal = await refusalOf(confirmStep(api, AUCTION, PARTICIPANT, STEP));

    expect(refusal).toMatchObject({ status: 409, code: 'step-auction-not-published' });
    expect(refusal.detail).toContain('currently it is Cancelled');
  });

  test('is refused for a step the participant does not have, and without the permission', async () => {
    const noStep = adminClientAnswering('step-confirm-404-step.json');
    const notAllowed = adminClientAnswering('step-confirm-403.json');

    expect(await refusalOf(confirmStep(noStep.api, AUCTION, PARTICIPANT, STEP))).toMatchObject({
      status: 404,
      code: 'workflow-step-not-found',
    });
    expect(await refusalOf(confirmStep(notAllowed.api, AUCTION, PARTICIPANT, STEP))).toMatchObject({
      status: 403,
      code: 'authorization-denied-exception',
    });
  });
});

describe('rejecting a submission', () => {
  test('sends the reason to the step’s reject address', async () => {
    const { api, backend } = adminClientAnswering('step-reject-200.json');

    await rejectStep(api, AUCTION, PARTICIPANT, STEP, 'The seal on the certificate is missing');

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: `${STEP_ADDRESS}/reject` });
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      reason: 'The seal on the certificate is missing',
    });
  });

  test('is refused without a reason and with one too short, at the field `reason`', async () => {
    const none = adminClientAnswering('step-reject-400-no-reason.json');
    const short = adminClientAnswering('step-reject-400-short.json');

    const withoutReason = await refusalOf(rejectStep(none.api, AUCTION, PARTICIPANT, STEP, ''));
    const tooShort = await refusalOf(rejectStep(short.api, AUCTION, PARTICIPANT, STEP, 'No'));

    expect(withoutReason.violations).toEqual([{ field: 'reason', message: 'Give a reason' }]);
    expect(tooShort.violations).toEqual([
      { field: 'reason', message: 'A reason has 5 to 255 characters' },
    ]);
  });

  test('is refused for a step that was rejected already', async () => {
    const { api } = adminClientAnswering('step-reject-409-not-submitted.json');

    const refusal = await refusalOf(rejectStep(api, AUCTION, PARTICIPANT, STEP, 'Rejected twice'));

    expect(refusal).toMatchObject({ status: 409, code: 'step-review-needs-submission' });
    expect(refusal.detail).toContain('this one is Rejected');
  });
});
