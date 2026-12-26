/** The history of an auction and of its parts, against the answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { commitsIn, listAuditLog } from '../audit';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f77c9847646b18de54f71';
const STEP = '6b2f77c9847646b18de54f7d';
const POLICY = '6b2f77c9847646b18de54f82';
const UNIT = '6b2f77c9847646b18de54f70';

describe('the history of an auction', () => {
  test('is a list of changes, the newest first, each with its property, both values and who made it when', async () => {
    const { api, backend } = adminClientAnswering('audit-200-auction.json');

    const changes = await listAuditLog(api, 'auction', AUCTION, { page: 0, size: 4 });

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${AUCTION}/audit-logs`);
    const sent = new URLSearchParams(backend.onlyCall.search);
    expect(sent.get('page')).toBe('0');
    expect(sent.get('size')).toBe('4');

    const [cancelled] = changes;
    expect(cancelled).toMatchObject({
      type: 'ValueChange',
      propertyName: 'status',
      left: { type: { PUBLISHED: 'Published' } },
      right: {
        type: { CANCELLED: 'Cancelled' },
        details: { cause: 'MANUAL', reason: 'The listed item is no longer available' },
      },
    });
    expect(cancelled?.commitMetadata.author).toMatch(/^e2e_auctioneer\./);
    // The moment with its offset, in the caller's zone.
    expect(cancelled?.commitMetadata.commitDateInstant).toMatch(/\+05:30$/);
    const instants = changes.map((change) => Date.parse(change.commitMetadata.commitDateInstant));
    expect([...instants].sort((a, b) => b - a)).toEqual(instants);
  });

  test('a page is counted in commits, not in changes: four commits made six changes', async () => {
    const { api } = adminClientAnswering('audit-200-auction.json');

    const changes = await listAuditLog(api, 'auction', AUCTION, { page: 0, size: 4 });

    expect(changes).toHaveLength(6);
    expect(commitsIn(changes)).toBe(4);
  });

  test('ends with the creation: a new object and the first value of every property', async () => {
    const { api } = adminClientAnswering('audit-200-auction-oldest.json');

    const changes = await listAuditLog(api, 'auction', AUCTION, { page: 2, size: 4 });

    expect(changes.map((change) => change.type)).toContain('NewObject');
    const title = changes.find(
      (change) => change.type === 'InitialValueChange' && change.propertyName === 'title',
    );
    expect(title).toMatchObject({ left: null, right: expect.stringMatching(/^Seeded SCHEDULED/) });
    // Fewer commits than were asked for: there is nothing older.
    expect(commitsIn(changes)).toBeLessThan(4);
  });

  test('a page behind the end is empty, not an error', async () => {
    const { api } = adminClientAnswering('audit-200-auction-beyond.json');

    expect(await listAuditLog(api, 'auction', AUCTION, { page: 9, size: 4 })).toEqual([]);
  });

  test('sends the author and the dates as the backend names them', async () => {
    const { api, backend } = adminClientAnswering('audit-200-auction-beyond.json');

    await listAuditLog(api, 'auction', AUCTION, {
      author: 'system',
      fromDateTime: '2026-12-01T00:00:00+05:30',
      tillDateTime: '2026-12-31T23:59:59+05:30',
    });

    const sent = new URLSearchParams(backend.onlyCall.search);
    expect(sent.get('author')).toBe('system');
    expect(sent.get('fromDateTime')).toBe('2026-12-01T00:00:00+05:30');
    expect(sent.get('tillDateTime')).toBe('2026-12-31T23:59:59+05:30');
  });

  test('is refused to who lacks the audit permission', async () => {
    const { api } = adminClientAnswering('audit-403.json');

    const refusal = await listAuditLog(api, 'auction', AUCTION).catch((problem) => problem);

    expect(isApiProblem(refusal) && refusal.code).toBe('authorization-denied-exception');
  });

  test('an id that is no auction’s has no history', async () => {
    const { api } = adminClientAnswering('audit-404-not-an-auction.json');

    const refusal = await listAuditLog(api, 'auction', STEP).catch((problem) => problem);

    expect(isApiProblem(refusal) && [refusal.status, refusal.code]).toEqual([
      404,
      'auction-not-found',
    ]);
  });
});

describe('the history of an auction’s parts', () => {
  test('a step has its own, at its own address: the terms as they were rewritten', async () => {
    const { api, backend } = adminClientAnswering('audit-200-step.json');

    const [rewritten] = await listAuditLog(api, 'step', STEP);

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/workflow/steps/${STEP}/audit-logs`);
    expect(rewritten).toMatchObject({
      type: 'ValueChange',
      propertyName: 'tncText',
      left: 'Offer only what you will pay.',
      right: 'Offer only what you will pay, and pay within three days.',
    });
  });

  test('a policy has its own', async () => {
    const { api, backend } = adminClientAnswering('audit-200-policy.json');

    const changes = await listAuditLog(api, 'policy', POLICY);

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/policies/${POLICY}/audit-logs`);
    expect(changes.find((change) => change.propertyName === 'limit')).toMatchObject({ right: 3 });
  });

  test('the unit has its own', async () => {
    const { api, backend } = adminClientAnswering('audit-200-unit.json');

    const changes = await listAuditLog(api, 'unit', UNIT);

    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/units/${UNIT}/audit-logs`);
    expect(changes.find((change) => change.propertyName === 'openingPrice')).toMatchObject({
      right: 10000,
    });
  });

  test('the id must be of the right kind: an auction’s id has no policy history', async () => {
    const { api } = adminClientAnswering('audit-404-not-a-policy.json');

    const refusal = await listAuditLog(api, 'policy', AUCTION).catch((problem) => problem);

    expect(isApiProblem(refusal) && [refusal.status, refusal.code]).toEqual([
      404,
      'policy-not-found',
    ]);
  });
});
