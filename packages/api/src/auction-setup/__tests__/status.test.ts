/** Publish, cancel, delete and the setup summary, against the answers recorded from the backend. */
import { listEntryCloseTypes } from '../model';
import { runOverdueAuction } from '../attention';
import { cancelAuction, deleteAuction, getSetupSummary, publishAuction } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const AUCTION = `/api/v1/auctions/${ID}`;

describe('the setup summary', () => {
  test('of a draft: not publishable, with what is missing on each screen', async () => {
    const { api, backend } = setupClientAnswering('setup-summary-200-draft.json');

    const summary = await getSetupSummary(api, ID);

    expect(backend.onlyCall.path).toBe(`${AUCTION}/setup-summary`);
    expect(backend.onlyCall.headers.get('x-expand')).toBeNull();
    expect(summary.publishable).toBe(false);
    expect(summary.steps?.SCHEDULE_AND_CLOSING?.missing).toEqual([
      { code: 'setup.schedule.required', message: 'Set when the auction starts and ends' },
    ]);
    expect(Object.keys(summary.steps ?? {})).toEqual([
      'BASICS_AND_UNIT',
      'OFFER_RULES',
      'SCHEDULE_AND_CLOSING',
      'PARTICIPATION',
      'AWARD',
    ]);
  });

  test('says when publishing has a question to ask', async () => {
    const { api } = setupClientAnswering('setup-summary-200-entry-close-required.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary).toMatchObject({ publishable: true, entryCloseRequired: true });
  });

  test('and when it has none: a mandatory step is due before the start', async () => {
    const { api } = setupClientAnswering('setup-summary-200-no-question.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary).toMatchObject({ publishable: true, entryCloseRequired: false });
  });

  test('asks for the full descriptions with X-Expand', async () => {
    const { api, backend } = setupClientAnswering('setup-summary-200-draft.json');

    await getSetupSummary(api, ID, { withEvaluations: true });

    expect(backend.onlyCall.headers.get('x-expand')).toBe('true');
  });

  test('with the full descriptions a rule or step that is set up comes as an evaluation, and its sentence is left out', async () => {
    const { api } = setupClientAnswering('setup-summary-200-expanded.json');

    const summary = await getSetupSummary(api, ID, { withEvaluations: true });

    const offerRules = summary.steps?.OFFER_RULES;
    // The settings keep their sentences; the price rule is said by its evaluation alone.
    expect(offerRules?.points?.map((point) => point.type)).toEqual([
      'MECHANISM',
      'PARTICIPANT_VISIBILITY',
      'OFFER_VISIBILITY',
    ]);
    expect(offerRules?.evaluations?.map((one) => [one.kind, one.type])).toEqual([
      ['POLICY', 'PRICE_PROGRESSION_POLICY'],
      ['POLICY', 'STEP_BASED_OFFER_PRICE_POLICY'],
    ]);
    // A price rule names the progression it belongs to.
    expect(offerRules?.evaluations?.[1]).toMatchObject({
      id: ID,
      parentId: ID,
      evaluation: {
        result: 'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
      },
    });
    expect(summary.steps?.PARTICIPATION?.evaluations?.[0]).toMatchObject({
      kind: 'STEP',
      type: 'TNC_FORM_STEP',
      evaluation: {
        result: 'Terms and Conditions',
        description:
          'Participants are required to accept the Terms and Conditions to join the Auction',
      },
    });
  });

  test('with the full descriptions what is not set up keeps its sentence, and a screen without rules has no evaluation', async () => {
    const { api } = setupClientAnswering('setup-summary-200-draft-expanded.json');

    const summary = await getSetupSummary(api, ID, { withEvaluations: true });

    expect(summary.steps?.OFFER_RULES).toMatchObject({ complete: false, evaluations: [] });
    expect(summary.steps?.AWARD?.points?.map((point) => point.text)).toEqual([
      'The winner is awarded at the close, without a confirmation',
      'The price is collected outside the platform',
    ]);
    expect(summary.steps?.AWARD?.evaluations?.map((one) => one.type)).toEqual([
      'WINNER_DETERMINATION_POLICY',
    ]);
  });
});

test('the three answers to "until when can people enter?" come with the platform’s sentences', async () => {
  const { api, backend } = setupClientAnswering('entry-close-types-200.json');

  const types = await listEntryCloseTypes(api);

  expect(backend.onlyCall.path).toBe('/api/v1/auctions/model/entry-close-types');
  expect(types).toEqual([
    { AT_START: 'Nobody enters once the auction has started' },
    { AT_CLOSE: 'People can enter until the scheduled close' },
    { BEFORE_CLOSE: 'People can enter until so long before the scheduled close' },
  ]);
});

describe('publishing', () => {
  test('is a POST with the answer to the question, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('publish-200.json');

    const done = await publishAuction(api, ID, { type: 'BEFORE_CLOSE', lead: 'PT30M' });

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: `${AUCTION}/publish` });
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      entryClose: { type: 'BEFORE_CLOSE', lead: 'PT30M' },
    });
    expect(done.etag).toBe('"5"');
  });

  test('sends no body where nothing is asked', async () => {
    const { api, backend } = setupClientAnswering('publish-200.json');

    await publishAuction(api, ID);

    expect(backend.onlyCall.body).toBe('');
    expect(backend.onlyCall.headers.get('content-type')).toBeNull();
  });

  test.each([
    [
      'publish-409-setup-incomplete.json',
      'auction-setup-incomplete',
      /^Correct these before publishing: /,
    ],
    [
      'publish-409-needs-entry-close.json',
      'auction-publish-needs-entry-close',
      /^Say until when people can enter/,
    ],
    [
      'publish-409-lead-exceeds-schedule.json',
      'entry-close-lead-exceeds-schedule',
      /the Auction runs 1 Hour/,
    ],
    [
      'publish-409-entry-close-not-with-step-deadline.json',
      'entry-close-not-with-step-deadline',
      /its mandatory step 'Terms and Conditions' is due before the start/,
    ],
    ['publish-409-not-allowed.json', 'auction-publish-not-allowed', /this one is Published$/],
    ['publish-404.json', 'auction-not-found', /^Auction not found$/],
  ])('%s is refused by its code, in the platform’s sentence', async (file, code, detail) => {
    const { api } = setupClientAnswering(file);

    await expect(publishAuction(api, ID, { type: 'AT_START' })).rejects.toMatchObject({
      code,
      detail: expect.stringMatching(detail),
    });
  });

  test('a time before the close that is missing is told at its field', async () => {
    const { api } = setupClientAnswering('publish-400-lead-missing.json');

    await expect(publishAuction(api, ID, { type: 'BEFORE_CLOSE' })).rejects.toMatchObject({
      status: 400,
      violations: [
        {
          field: 'entryClose.leadOnlyBeforeClose',
          message:
            'Say how long before the scheduled close the entry closes with BEFORE_CLOSE, and only with it',
        },
      ],
    });
  });
});

describe('cancelling', () => {
  test('is a POST with the reason', async () => {
    const { api, backend } = setupClientAnswering('cancel-200.json');

    await cancelAuction(api, ID, 'The item is no longer available');

    expect(backend.onlyCall).toMatchObject({ method: 'POST', path: `${AUCTION}/cancel` });
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      reason: 'The item is no longer available',
    });
  });

  test('a reason that is too short is told at the reason', async () => {
    const { api } = setupClientAnswering('cancel-400-reason.json');

    await expect(cancelAuction(api, ID, 'no')).rejects.toMatchObject({
      violations: [{ field: 'reason', message: 'A reason has 5 to 255 characters' }],
    });
  });

  test.each([
    ['cancel-409-not-allowed.json', 'auction-cancel-not-allowed'],
    ['cancel-409-already-cancelled.json', 'auction-already-cancelled'],
  ])('%s is refused by its code', async (file, code) => {
    const { api } = setupClientAnswering(file);

    await expect(cancelAuction(api, ID, 'Any reason at all')).rejects.toMatchObject({ code });
  });
});

describe('deleting', () => {
  test('is a DELETE of the auction', async () => {
    const { api, backend } = setupClientAnswering('delete-200.json');

    await deleteAuction(api, ID);

    expect(backend.onlyCall).toMatchObject({ method: 'DELETE', path: AUCTION });
  });

  test.each([
    ['delete-409-published.json', 'auction-setup-frozen'],
    ['delete-404.json', 'auction-not-found'],
  ])('%s is refused by its code', async (file, code) => {
    const { api } = setupClientAnswering(file);

    await expect(deleteAuction(api, ID)).rejects.toMatchObject({ code });
  });
});

describe('running an overdue auction', () => {
  test('posts without a body; what it did is not read from the answer', async () => {
    const { api, backend } = setupClientAnswering('run-overdue-200.json');

    await runOverdueAuction(api, ID);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`${AUCTION}/run-overdue`);
    expect(backend.onlyCall.body).toBe('');
  });

  test('nothing is due any more: refused with auction-not-overdue and the platform’s sentence', async () => {
    const { api } = setupClientAnswering('run-overdue-409-not-overdue.json');

    await expect(runOverdueAuction(api, ID)).rejects.toMatchObject({
      status: 409,
      code: 'auction-not-overdue',
      detail: 'Nothing of this auction is overdue: it is Live. Reload the list',
    });
  });
});
