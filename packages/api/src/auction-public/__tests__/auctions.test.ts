/** The list one browses, against the answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { listVisibleAuctions, pictureAddressOfListing } from '../auctions';
import { publicClientAnswering } from './recorded';

describe('the auctions a caller may see', () => {
  test('are asked for with the filters and the page, and nothing that is not set', async () => {
    const { api, backend } = publicClientAnswering('visible-auctions-200-none.json');

    await listVisibleAuctions(api, {
      phrases: ['phone'],
      categories: ['c1', 'c2'],
      direction: 'REVERSE',
      fromTime: '2026-12-20T00:00:00+05:30',
      page: 2,
      size: 12,
    });

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe('/api/v1/auctions/visible');
    expect(new URLSearchParams(backend.onlyCall.search).toString()).toBe(
      new URLSearchParams([
        ['phrases', 'phone'],
        ['categories', 'c1'],
        ['categories', 'c2'],
        ['direction', 'REVERSE'],
        ['fromTime', '2026-12-20T00:00:00+05:30'],
        ['page', '2'],
        ['size', '12'],
      ]).toString(),
    );
  });

  test('without filters the first page is asked for as the backend pages it', async () => {
    const { api, backend } = publicClientAnswering('visible-auctions-200-none.json');

    const page = await listVisibleAuctions(api);

    expect(backend.onlyCall.search).toBe('');
    expect(page.content).toEqual([]);
    expect(page.page.totalRecords).toBe(0);
  });

  test('a visitor reads a live auction with its currency, its price and its round, and no invitation', async () => {
    const { api } = publicClientAnswering('visible-auctions-200-visitor-live.json');

    const [auction] = (await listVisibleAuctions(api)).content;

    expect(nameOf(auction!.status.type)).toBe('LIVE');
    expect(auction!.settings.currency).toBe('INR');
    expect(auction!.unit?.openingPrice).toBe(10000);
    expect(auction!.round?.standingPrice).toBe(10000);
    expect(auction!.closesAt).toBe(auction!.round?.closesAt);
    expect(auction!.myInvitation).toBeUndefined();
  });

  test('a participant who joined a public auction reads their own invitation as NA', async () => {
    const { api } = publicClientAnswering('visible-auctions-200-participant-joined.json');

    const [auction] = (await listVisibleAuctions(api)).content;

    expect(nameOf(auction!.status.type)).toBe('PUBLISHED');
    expect(nameOf(auction!.myInvitation!.status!)).toBe('NA');
    expect(auction!.myInvitation!.expiresAt).toBeUndefined();
  });

  test.each([
    ['visible-auctions-400-direction.json', 'bad-request'],
    ['visible-auctions-400-phrases.json', 'constraint-violation-exception'],
  ])('a refused filter (%s) is a problem with the code %s', async (file, code) => {
    const { api } = publicClientAnswering(file);

    const refusal = await listVisibleAuctions(api, { direction: 'SIDEWAYS' }).catch(
      (problem: unknown) => problem,
    );

    expect(isApiProblem(refusal) && refusal.status).toBe(400);
    expect(isApiProblem(refusal) && refusal.code).toBe(code);
  });
});

test("a listing's picture is read at the address anyone may read", () => {
  expect(pictureAddressOfListing('65f014c3e9dc326dd15edef7')).toBe(
    '/api/v1/listings/65f014c3e9dc326dd15edef7/thumbnail/content',
  );
});
