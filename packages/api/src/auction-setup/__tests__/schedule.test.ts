/** The schedule set, read and changed: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { reschedule, setSchedule, type ScheduleInput } from '../schedule';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const SCHEDULE = `/api/v1/auctions/${ID}/schedule`;

const START = '2027-12-20T10:00:00+05:30';
const BY_DURATION: ScheduleInput = {
  startTime: START,
  endMode: 'DURATION',
  offerDuration: 'PT2H',
  softClose: { reference: 'FROM_AUCTION_END_TIME', duration: 'PT2M', limit: 5 },
};
const BY_END_TIME: ScheduleInput = {
  startTime: START,
  endMode: 'TIME_RANGE',
  endTime: '2027-12-20T12:00:00+05:30',
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the first schedule', () => {
  test('that runs for a set time is put with its soft close and the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('schedule-put-201-duration-soft-close.json');

    const saved = await setSchedule(api, ID, BY_DURATION, '"2"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(SCHEDULE);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(BY_DURATION);
    expect(saved).toEqual({ id: ID, etag: '"3"' });
  });

  test('that ends at a set time is put with its end', async () => {
    const { api, backend } = setupClientAnswering('schedule-put-201-time-range.json');

    const saved = await setSchedule(api, ID, BY_END_TIME, '"1"');

    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(BY_END_TIME);
    expect(saved.etag).toBe('"2"');
  });

  test.each([
    [
      'a start in the past',
      'schedule-put-400-start-in-the-past.json',
      'startTime',
      'must be a future date',
    ],
    [
      'a soft close under a minute',
      'schedule-put-400-soft-close-too-short.json',
      'softClose.extensionAtLeastAMinute',
      'A soft close must add at least 1 minute',
    ],
  ])('%s is refused at its property', async (_what, answer, field, message) => {
    const { api } = setupClientAnswering(answer);

    const refusal = await refusalOf(setSchedule(api, ID, BY_DURATION, '"2"'));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([{ field, message }]);
  });

  test.each([
    [
      'schedule-put-400-needs-duration.json',
      400,
      'schedule-needs-duration',
      'Set how long the offer period runs',
    ],
    [
      'schedule-put-400-needs-end-time.json',
      400,
      'schedule-needs-end-time',
      'Set the end date and time',
    ],
    [
      'schedule-put-400-end-not-after-start.json',
      400,
      'schedule-end-not-after-start',
      'Auction end time must be after start time',
    ],
    [
      'schedule-put-409-already-scheduled.json',
      409,
      'auction-already-scheduled',
      'Auction is already scheduled, reschedule it instead',
    ],
    [
      'schedule-put-409-soft-close-not-for-mechanism.json',
      409,
      'policy-not-for-mechanism',
      'Soft Close Policy does not apply to Sealed auctions',
    ],
  ])('%s: refused by its code, in the backend’s sentence', async (answer, status, code, detail) => {
    const { api } = setupClientAnswering(answer);

    const refusal = await refusalOf(setSchedule(api, ID, BY_DURATION, '"2"'));

    expect(refusal.status).toBe(status);
    expect(refusal.code).toBe(code);
    expect(refusal.detail).toBe(detail);
    expect(refusal.violations).toEqual([]);
  });

  test('shorter than the price rules before the last is refused with both lengths', async () => {
    const { api } = setupClientAnswering('schedule-put-409-shorter-than-price-rules.json');

    const refusal = await refusalOf(setSchedule(api, ID, BY_DURATION, '"2"'));

    expect(refusal.code).toBe('schedule-shorter-than-price-rule-policies');
    expect(refusal.detail).toMatch(
      /^The auction would run 20 Minutes, but the price rule policies/,
    );
  });
});

describe('a scheduled auction', () => {
  test('reads its start and its worked-out end, not a duration, and the latest close a limited soft close allows', async () => {
    const { api } = setupClientAnswering('auction-scheduled-duration-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.schedule).toEqual({
      startTime: START,
      endTime: '2027-12-20T12:00:00+05:30',
      endMode: { DURATION: 'Runs for a set time' },
    });
    expect(auction.closesAt).toBe('2027-12-20T12:00:00+05:30');
    // Five extensions of two minutes.
    expect(auction.latestPossibleClose).toBe('2027-12-20T12:10:00+05:30');
    expect(
      (auction.policies ?? []).find((policy) => 'SOFT_CLOSE_POLICY' in (policy.type ?? {})),
    ).toEqual(
      expect.objectContaining({
        reference: { FROM_AUCTION_END_TIME: 'From Auction End Time' },
        duration: 'PT2M',
        limit: 5,
      }),
    );
  });

  test('that ends at a set time says so, and has no latest close without a soft close', async () => {
    const { api } = setupClientAnswering('auction-scheduled-time-range-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.schedule?.endMode).toEqual({ TIME_RANGE: 'Ends at a set time' });
    expect(auction.latestPossibleClose ?? null).toBeNull();
  });
});

describe('a reschedule', () => {
  test('patches only what changed, with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('schedule-patch-200-start.json');
    const change = { startTime: '2027-12-21T09:30:00+05:30' };

    const saved = await reschedule(api, ID, change, '"3"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(SCHEDULE);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"3"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(change);
    expect(saved.etag).toBe('"4"');
  });

  test('to an end at a set time sends the mode with its end', async () => {
    const { api, backend } = setupClientAnswering('schedule-patch-200-time-range.json');
    const change = { endMode: 'TIME_RANGE', endTime: '2027-12-21T13:00:00+05:30' } as const;

    await reschedule(api, ID, change, '"5"');

    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(change);
  });

  test('of nothing is refused', async () => {
    const { api } = setupClientAnswering('schedule-patch-400-empty.json');

    const refusal = await refusalOf(reschedule(api, ID, {}, '"3"'));

    expect(refusal.code).toBe('empty-update-request');
  });
});
