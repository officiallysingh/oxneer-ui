/** The listings an auction screen reads, against the answers recorded from the backend. */
import { getAuctionListing, searchAuctionListings } from '../auction-listings';
import { listingsClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

describe('finding listings by name', () => {
  test('sends the phrase and asks for the first page of that size', async () => {
    const { api, backend } = listingsClientAnswering('auction-listings-200.json');

    const page = await searchAuctionListings(api, { phrase: '  Phone ', size: 2 });

    expect(backend.onlyCall.path).toBe('/api/v1/listings');
    expect(backend.onlyCall.search).toBe('?phrases=Phone&page=0&size=2');
    expect(page.content.map((listing) => listing.name)).toEqual([
      'Recorded phone lot 1',
      'Recorded phone lot 2',
    ]);
    expect(page.page.totalRecords).toBeGreaterThan(2);
  });

  test('without a phrase it asks for every listing, twenty of them', async () => {
    const { api, backend } = listingsClientAnswering('auction-listings-200.json');

    await searchAuctionListings(api);

    expect(backend.onlyCall.search).toBe('?page=0&size=20');
  });

  test('for a unit only listings with free stock are asked for, each with how much is free', async () => {
    const { api, backend } = listingsClientAnswering('auction-listings-available-200.json');

    const page = await searchAuctionListings(api, {
      phrase: 'iPhone',
      size: 5,
      withFreeStock: true,
    });

    expect(backend.onlyCall.search).toBe('?phrases=iPhone&available=true&page=0&size=5');
    expect(page.content[0]).toMatchObject({
      name: 'iPhone X',
      quantity: { available: 5 },
      subCategory: { id: ID, name: 'Mobile' },
    });
  });
});

test('one listing is read by its id, to name it', async () => {
  const { api, backend } = listingsClientAnswering('auction-listing-200.json');

  const listing = await getAuctionListing(api, ID);

  expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}`);
  expect(listing).toMatchObject({ id: ID, name: 'Recorded phone lot 1' });
});
