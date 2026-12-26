/** The listing calls, against the answers recorded from the backend. */
import { isApiProblem } from '../../problem';
import {
  createListing,
  deleteListing,
  getListing,
  listingThumbnailAddress,
  listListings,
  updateListing,
} from '../listings';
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

describe('creating a listing', () => {
  const NEW = {
    name: 'Lane fifty probe lot f5',
    description: 'Lane fifty probe lot f5, recorded',
    quantity: 2,
    subCategory: '6b2f542469c30fea363629ca',
    tags: ['lane50'],
  };

  test('sends the details with the quantity and answers the id and the first version', async () => {
    const { api, backend } = listingsClientAnswering('listing-create-201.json');

    const created = await createListing(api, NEW);

    expect(backend.onlyCall.path).toBe('/api/v1/listings');
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual(NEW);
    expect(created).toEqual({ id: '6b2f8994847646b18de60531', etag: '"0"' });
  });

  test('a name another listing has is a conflict that names the name only in its sentence', async () => {
    const { api } = listingsClientAnswering('listing-create-409-name.json');

    const refusal = await createListing(api, NEW).catch((error: unknown) => error);

    expect(isApiProblem(refusal) && refusal).toMatchObject({
      code: 'conflict',
      detail: 'A listing with this name already exists',
      violations: [],
    });
  });

  test('a description another listing has is a conflict that names nothing', async () => {
    const { api } = listingsClientAnswering('listing-create-409-description.json');

    const refusal = await createListing(api, { ...NEW, name: 'Lane fifty probe lot f6' }).catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal).toMatchObject({
      code: 'conflict',
      detail: 'The request conflicts with existing data',
      violations: [],
    });
  });

  test('what the rules refuse comes back at its field', async () => {
    const { api } = listingsClientAnswering('listing-create-400.json');

    const refusal = await createListing(api, { ...NEW, name: 'L', quantity: 0 }).catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal.violations).toEqual(
      expect.arrayContaining([
        { field: 'quantity', message: 'Quantity must be at least 1' },
        { field: 'name', message: 'size must be between 2 and 256' },
      ]),
    );
  });
});

describe('changing a listing', () => {
  const ID_CHANGED = '6b2f8994847646b18de60531';

  test('sends only what changes with the version it was read at, and answers the next version', async () => {
    const { api, backend } = listingsClientAnswering('listing-update-200.json');

    const saved = await updateListing(
      api,
      ID_CHANGED,
      { name: 'Lane fifty probe lot f5b', tags: [] },
      '"0"',
    );

    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID_CHANGED}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"0"');
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual({
      name: 'Lane fifty probe lot f5b',
      tags: [],
    });
    expect(saved.etag).toBe('"1"');
  });

  test('a version that is no longer the latest is refused as changed', async () => {
    const { api } = listingsClientAnswering('listing-update-409-changed.json');

    const refusal = await updateListing(api, ID_CHANGED, { name: 'Another' }, '"0"').catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal.code).toBe('resource-changed');
  });

  test('a change that names only what the backend does not read is refused as empty', async () => {
    const { api } = listingsClientAnswering('listing-update-400-empty.json');

    // The quantity is not part of a change: the backend reads none.
    const refusal = await updateListing(api, ID_CHANGED, {}, '"1"').catch(
      (error: unknown) => error,
    );

    expect(isApiProblem(refusal) && refusal.code).toBe('empty-update-request');
  });

  test('a listing is deleted at its own address', async () => {
    const { api, backend } = listingsClientAnswering('listing-delete-200.json');

    await deleteListing(api, ID_CHANGED);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID_CHANGED}`);
  });
});
