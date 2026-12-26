/** The listing calls, against the answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import { getListing, listingThumbnailAddress, listListings } from '../listings';
import { listingsClientAnswering } from './recorded';

const ID = '6b2f84f1847646b18de5c001';

describe('the list of listings', () => {
  test('asks for a page by phrases, stock, categories and name, and answers each listing with its stock', async () => {
    const { api, backend } = listingsClientAnswering('listings-page-200.json');

    const page = await listListings(api, {
      phrases: ['Lane', 'probe'],
      available: true,
      categories: ['c1'],
      subCategories: ['s1', 's2'],
      page: 0,
      size: 16,
      sort: ['name,asc'],
    });

    expect(backend.onlyCall.path).toBe('/api/v1/listings');
    expect(backend.onlyCall.search).toBe(
      '?phrases=Lane&phrases=probe&available=true&categories=c1&subCategories=s1&subCategories=s2&page=0&size=16&sort=name%2Casc',
    );
    expect(page.page.totalRecords).toBe(1);
    expect(page.content[0]).toMatchObject({
      id: ID,
      name: 'Lane fifty probe lot q1',
      tags: ['lane50'],
      category: { name: 'Electronics', icon: 'FaKeyboard' },
      subCategory: { name: 'Mobile' },
      quantity: { available: 4, reserved: {}, allocated: {}, settled: {} },
      available: true,
      editable: true,
      // A list answers the summary: no catalogue values.
      catalogueValues: null,
    });
  });

  test('a sort by anything but the name is refused', async () => {
    const { api } = listingsClientAnswering('listings-page-400-sort.json');

    const refusal = await listListings(api, { sort: ['createdAt,desc'] }).catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal.code).toBe('invalid-sort-property');
  });
});

describe('one listing', () => {
  test('is asked for in full, and answers its version, its chosen thumbnail and its catalogue values', async () => {
    const { api, backend } = listingsClientAnswering('listing-get-200.json');

    const listing = await getListing(api, ID);

    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}`);
    expect(backend.onlyCall.headers.get('x-expand')).toBe('true');
    expect(listing.etag).toBe('"1"');
    expect(listing.data).toMatchObject({
      name: 'Lane fifty probe lot q1',
      thumbnailId: '6b2f8508847646b18de5c2e9',
      catalogueValues: {
        typeId: '6b2f543869c30fea3638b2a1',
        revision: 1,
        values: { ram: '8 GB', screen: '6.1 inches' },
      },
    });
  });

  test('that is gone is a 404 with its code', async () => {
    const { api } = listingsClientAnswering('listing-get-404.json');

    const refusal = await getListing(api, 'gone').catch((error: unknown) => error);

    expect(isApiProblem(refusal) && refusal.code).toBe('listing-not-found');
  });
});

test('the picture that stands for a listing has an address of its own', () => {
  expect(listingThumbnailAddress(ID)).toBe(`/api/v1/listings/${ID}/thumbnail/content`);
});
