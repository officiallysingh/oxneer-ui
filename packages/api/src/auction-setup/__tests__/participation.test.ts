/** The Participation screen's calls: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import {
  changePreAuctionRules,
  setPreAuctionRules,
  type MinimumParticipantsPolicyInput,
  type PreAuctionRulesInput,
} from '../participation';
import { addPolicy, deletePolicy, updatePolicy } from '../policies';
import { getSetupSummary } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const RULES = `/api/v1/auctions/${ID}/pre-auction-rules`;
const POLICY = `/api/v1/auctions/${ID}/policies/${ID}`;

const MINIMUM: MinimumParticipantsPolicyInput = {
  type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
  count: 4,
  preStartValidationDuration: 'PT1H',
};

const FIRST_SAVE: PreAuctionRulesInput = {
  policies: [MINIMUM],
  steps: [
    { type: 'TNC_FORM_STEP', mandatory: true, tncText: 'Be fair.', deadline: 'PT24H' },
    { type: 'BANK_DETAIL_FORM_STEP', phase: 'PRE_AUCTION', mandatory: true },
  ],
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the first save of the phase', () => {
  test('posts policies and steps together, without the auction’s version, and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('pre-auction-rules-post-201.json');

    const saved = await setPreAuctionRules(api, ID, FIRST_SAVE);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(RULES);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(FIRST_SAVE);
    expect(saved.etag).toBe('"2"');
  });

  test('reads back as a policy, steps in the platform’s order and no reminder lead', async () => {
    const { api } = setupClientAnswering('auction-with-pre-auction-rules-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(
      (auction.policies ?? []).find(
        (policy) => 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY' in (policy.type ?? {}),
      ),
    ).toEqual(expect.objectContaining({ id: ID, count: 4, preStartValidationDuration: 'PT1H' }));
    expect(auction.workflow).toEqual([
      expect.objectContaining({
        type: { TNC_FORM_STEP: 'TnC Form Step' },
        phase: { PRE_AUCTION: 'Pre Auction' },
        order: 1,
        mandatory: true,
        deadline: 'PT24H',
        tncText: 'Be fair.',
        participantOnly: true,
      }),
      expect.objectContaining({
        type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
        order: 2,
        participantOnly: false,
      }),
    ]);
    // A step without a deadline of its own reads back without one.
    expect(auction.workflow?.[1]).not.toHaveProperty('deadline');
    expect(auction.settings?.reminderLeads).toEqual({ preAuction: [], postAuction: [] });
  });

  test('with a deadline and no reminder lead is said to be missing by the summary', async () => {
    const { api } = setupClientAnswering('setup-summary-pre-auction-rules-200.json');

    const summary = await getSetupSummary(api, ID);

    expect(summary.steps?.PARTICIPATION?.missing).toEqual([
      {
        code: 'setup.participation.reminder.leads.required',
        message: 'Steps have deadlines: say how long before them participants are reminded',
      },
    ]);
    expect(summary.steps?.PARTICIPATION?.points?.map((point) => point.text)).toEqual([
      'At least 4 participants, checked 1 Hour before the start and again at the start',
      'Accept the terms and conditions, due 1 Day before the start',
      'Give bank details',
    ]);
  });

  test('of no participant is refused at the policy’s count', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-post-400-count.json');

    const refusal = await refusalOf(setPreAuctionRules(api, ID, FIRST_SAVE));

    expect(refusal.violations).toEqual([
      { field: 'policies[0].count', message: 'must be greater than 0' },
    ]);
  });

  test('with a check under five minutes before the start is refused at a property of its own', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-post-400-check-too-late.json');

    const refusal = await refusalOf(setPreAuctionRules(api, ID, FIRST_SAVE));

    expect(refusal.violations).toEqual([
      {
        field: 'policies[0].checkAtStartOrEarlyEnough',
        message:
          'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
      },
    ]);
  });

  test('with a reminder lead given twice is refused at the list', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-post-400-lead-twice.json');

    const refusal = await refusalOf(
      setPreAuctionRules(api, ID, { reminderLeads: ['PT2H', 'PT2H'] }),
    );

    expect(refusal.violations).toEqual([
      { field: 'reminderLeads', message: 'Each reminder lead is given once' },
    ]);
  });

  test('is refused by its code once the phase holds something', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-post-409-already-set.json');

    const refusal = await refusalOf(setPreAuctionRules(api, ID, { reminderLeads: ['PT24H'] }));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('pre-auction-rules-already-set');
  });
});

describe('the reminder leads, changed afterwards', () => {
  test('are patched with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('pre-auction-rules-patch-200.json');

    const saved = await changePreAuctionRules(api, ID, { reminderLeads: ['PT24H', 'PT2H'] }, '"2"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(RULES);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ reminderLeads: ['PT24H', 'PT2H'] });
    expect(saved.etag).toBe('"3"');
  });

  test('a change of nothing is refused by its code', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-patch-400-empty.json');

    const refusal = await refusalOf(changePreAuctionRules(api, ID, {}, '"2"'));

    expect(refusal.code).toBe('empty-update-request');
  });

  test('a lead given twice is refused at the list', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-patch-400-lead-twice.json');

    const refusal = await refusalOf(
      changePreAuctionRules(api, ID, { reminderLeads: ['PT2H', 'PT2H'] }, '"4"'),
    );

    expect(refusal.violations).toEqual([
      { field: 'reminderLeads', message: 'Each reminder lead is given once' },
    ]);
  });
});

describe('the minimum participants policy, on its own', () => {
  test('is changed under its id with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('policy-put-200-minimum-participants.json');
    const counted = { type: MINIMUM.type, count: 6 } as MinimumParticipantsPolicyInput;

    const saved = await updatePolicy(api, ID, ID, counted, '"5"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(POLICY);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"5"');
    expect(saved.etag).toBe('"6"');
  });

  test('a check under five minutes is refused at a property without the first save’s prefix', async () => {
    const { api } = setupClientAnswering('policy-put-400-minimum-participants-check-too-late.json');

    const refusal = await refusalOf(updatePolicy(api, ID, ID, MINIMUM, '"6"'));

    expect(refusal.violations).toEqual([
      {
        field: 'checkAtStartOrEarlyEnough',
        message:
          'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
      },
    ]);
  });

  test('is deleted, and added again, without the auction’s version', async () => {
    const { api, backend } = setupClientAnswering(
      'policy-delete-200-minimum-participants.json',
      'policy-post-201-minimum-participants.json',
    );

    const removed = await deletePolicy(api, ID, ID);
    const added = await addPolicy(api, ID, MINIMUM);

    const sent = backend.requests.filter((request) => request.path.startsWith('/api/v1/auctions'));
    expect(sent.map((request) => `${request.method} ${request.headers.get('If-Match')}`)).toEqual([
      'DELETE null',
      'POST null',
    ]);
    expect(removed.etag).toBe('"8"');
    expect(added).toEqual({ id: ID, etag: '"9"' });
  });
});
