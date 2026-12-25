/** The calls for one step of the auction's workflow: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { addStep, changeStep, deleteStep, type WorkflowStepInput } from '../workflow';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const STEPS = `/api/v1/auctions/${ID}/workflow`;
const STEP = `${STEPS}/${ID}`;

const TERMS: WorkflowStepInput = {
  type: 'TNC_FORM_STEP',
  name: 'Terms and conditions',
  mandatory: true,
  tncText: '<p>Be fair.</p>',
  deadline: 'PT24H',
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('a step added on its own', () => {
  test('is posted without the auction’s version and answers the step’s id and the next version', async () => {
    const { api, backend } = setupClientAnswering('workflow-post-201.json');

    const saved = await addStep(api, ID, TERMS);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(STEPS);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(TERMS);
    expect(saved).toEqual({ id: ID, etag: '"2"' });
  });

  test('is refused when the auction has a step of that kind', async () => {
    const { api } = setupClientAnswering('workflow-post-409-already-exists.json');

    const refusal = await refusalOf(addStep(api, ID, TERMS));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('workflow-step-already-exists');
    expect(refusal.detail).toBe('TnC Form Step already exists in the Auction Workflow');
  });

  test('names a refused property without a prefix', async () => {
    const { api } = setupClientAnswering('workflow-post-400-deadline.json');

    const refusal = await refusalOf(addStep(api, ID, { ...TERMS, deadline: 'PT0S' }));

    expect(refusal.violations).toEqual([
      {
        field: 'deadline',
        message:
          'A deadline must be more than zero: leave it out for a step without a deadline of its own',
      },
    ]);
  });
});

describe('a saved step', () => {
  test('reads back in the auction with its document and whether only the participant does it', async () => {
    const { api } = setupClientAnswering('auction-with-steps-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.workflow).toEqual([
      expect.objectContaining({
        type: { TNC_FORM_STEP: 'TnC Form Step' },
        name: 'Terms of sale',
        order: 1,
        deadline: 'PT24H',
        tncText: null,
        tncBlobId: ID,
        participantOnly: true,
      }),
      expect.objectContaining({
        type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
        order: 2,
        mandatory: false,
        participantOnly: false,
      }),
    ]);
    expect(auction.workflow?.[1]).not.toHaveProperty('deadline');
  });

  test('is changed whole under its id, with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('workflow-put-200.json');
    const change = { ...TERMS, name: 'Terms of sale', deadline: 'PT48H' };

    const saved = await changeStep(api, ID, ID, change, '"3"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(STEP);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"3"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(change);
    expect(saved.etag).toBe('"4"');
  });

  test('says what is wrong with a change, each at its property', async () => {
    const { api } = setupClientAnswering('workflow-put-400-terms-empty.json');

    const refusal = await refusalOf(changeStep(api, ID, ID, { ...TERMS, tncText: '' }, '"5"'));

    expect(refusal.violations.map((violation) => violation.field)).toEqual([
      'textOrFileGiven',
      'deadline',
    ]);
    expect(refusal.violations[0]?.message).toBe(
      'Terms and conditions need a text or an uploaded file',
    );
  });

  test.each([
    ['workflow-put-409-type-mismatch.json', 409, 'step-update-type-mismatch'],
    ['workflow-put-404-unknown-step.json', 404, 'workflow-step-not-found'],
    ['workflow-put-404-unknown-blob.json', 404, 'blob-not-found'],
  ])('is refused by its code (%s)', async (answer, status, code) => {
    const { api } = setupClientAnswering(answer);

    const refusal = await refusalOf(changeStep(api, ID, ID, TERMS, '"5"'));

    expect(refusal.status).toBe(status);
    expect(refusal.code).toBe(code);
  });

  test('is deleted without the auction’s version and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('workflow-delete-200.json');

    const saved = await deleteStep(api, ID, ID);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(STEP);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(saved.etag).toBe('"14"');
  });
});
