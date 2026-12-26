/**
 * The result of an auction against the answers recorded from the backend: the settlements of an
 * awarded auction before and after its winner's deadline, and after a declared default.
 */
import { isApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { getAuctionResult } from '../result';
import { adminClientAnswering } from './recorded';

const AUCTION = '6b2f8a3a847646b18de60699';

describe('the result of an auction', () => {
  test('is read from the auction’s result address', async () => {
    const { api, backend } = adminClientAnswering('auction-result-200-awarded.json');

    await getAuctionResult(api, AUCTION);

    expect(backend.onlyCall).toMatchObject({
      method: 'GET',
      path: `/api/v1/auctions/${AUCTION}/result`,
    });
  });

  test('gives each winner’s steps with the time each is due', async () => {
    const { api } = adminClientAnswering('auction-result-200-awarded.json');

    const result = await getAuctionResult(api, AUCTION);

    expect(result.settlements).toHaveLength(1);
    expect(result.settlements?.[0]).toMatchObject({
      participantId: '6b2f8a3a847646b18de606ba',
      steps: [
        {
          stepId: '6b2f8a3a847646b18de606aa',
          name: 'Winning amount',
          mandatory: true,
          dueAt: '2026-12-26T15:05:18.365+05:30',
          missed: false,
        },
      ],
    });
  });

  test('says that a step is missed once its deadline has passed', async () => {
    const { api } = adminClientAnswering('auction-result-200-missed.json');

    const result = await getAuctionResult(api, AUCTION);

    expect(result.settlements?.[0]?.steps?.[0]?.missed).toBe(true);
    expect(result.status?.type && nameOf(result.status.type)).toBe('AWARDED');
  });

  test('a step of an auction that ended unfulfilled is no longer missed', async () => {
    const { api } = adminClientAnswering('auction-result-200-unfulfilled.json');

    const result = await getAuctionResult(api, AUCTION);

    expect(result.status?.type && nameOf(result.status.type)).toBe('UNFULFILLED');
    expect(result.settlements?.[0]?.steps?.[0]?.missed).toBe(false);
  });

  test('is refused to who may read the auction but not its offers', async () => {
    const { api } = adminClientAnswering('auction-result-403.json');

    const refusal: unknown = await getAuctionResult(api, AUCTION).then(
      () => null,
      (problem: unknown) => problem,
    );

    expect(isApiProblem(refusal) && refusal.status).toBe(403);
  });
});
