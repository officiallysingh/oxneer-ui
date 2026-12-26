/**
 * The steps that ask for a form: against the answers recorded from the backend. The forms
 * themselves are metadata's (`metadata/__tests__/form-types.test.ts`).
 */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { addStep, type WorkflowStepInput } from '../workflow';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

const PARTICIPATION_FORM: WorkflowStepInput = {
  type: 'PARTICIPATION_FORM_STEP',
  name: 'Bidder profile',
  mandatory: true,
  typeId: ID,
  revision: 2,
  manualApproval: true,
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('a step that asks for a form', () => {
  test('reads back with the form, its revision and, for the participation form, who approves', async () => {
    const { api } = setupClientAnswering('auction-with-form-steps-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.workflow).toEqual([
      expect.objectContaining({
        type: { PARTICIPATION_FORM_STEP: 'Participation Form Step' },
        typeId: ID,
        revision: 1,
        manualApproval: false,
        deadline: 'PT24H',
        participantOnly: false,
      }),
      expect.objectContaining({
        type: { FORM_STEP: 'Custom Form Step' },
        name: 'Extra questions',
        typeId: ID,
        revision: 1,
      }),
      expect.objectContaining({ type: { FORM_STEP: 'Custom Form Step' }, name: 'More questions' }),
    ]);
  });

  test('is refused without a form, each missing property named', async () => {
    const { api } = setupClientAnswering('workflow-post-400-form-not-chosen.json');

    const refusal = await refusalOf(
      addStep(api, ID, { type: 'PARTICIPATION_FORM_STEP' } as WorkflowStepInput),
    );

    expect(refusal.violations.map((violation) => violation.field).sort()).toEqual([
      'manualApproval',
      'revision',
      'typeId',
    ]);
  });

  test.each([
    ['workflow-post-404-form-revision-not-found.json', 404, 'managed-type-revision-not-found'],
    ['workflow-post-409-form-type-kind-mismatch.json', 409, 'managed-type-kind-mismatch'],
    ['workflow-post-409-form-type-deleted.json', 409, 'managed-type-deleted'],
  ])('is refused by its code when the form can’t be taken (%s)', async (answer, status, code) => {
    const { api } = setupClientAnswering(answer);

    const refusal = await refusalOf(addStep(api, ID, PARTICIPATION_FORM));

    expect(refusal.status).toBe(status);
    expect(refusal.code).toBe(code);
    expect(refusal.detail).not.toBe('');
  });
});
