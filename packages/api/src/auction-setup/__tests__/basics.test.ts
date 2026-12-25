/** Creating an auction and changing it with its version, against the answers recorded from the backend. */
import { createAuction, updateAuction, type AuctionCreation } from '../basics';
import { isApiProblem } from '../../problem';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

const NEW_AUCTION: AuctionCreation = {
  type: 'SIMPLE',
  title: 'Apple iPhone X lot',
  description: 'One Apple iPhone X, silver, 64 GB, boxed',
  direction: 'FORWARD',
  accessibility: 'PUBLIC',
  settings: {
    currency: 'INR',
    timeZone: 'Asia/Kolkata',
    roundingMode: 'HALF_UP',
    startEmailLead: 'PT10M',
    auctioneers: ['kiran.shah'],
  },
  subCategories: ['65f014c3e9dc326dd15edef8'],
  tags: ['apple', 'used phone'],
  unit: {
    type: 'SINGLE_UNIT',
    name: 'iPhone X',
    item: { id: '65f014c3e9dc326dd15edef9', name: 'iPhone X (Silver, 64 GB)', quantity: 1 },
    openingPrice: 45000,
  },
};

describe('creating an auction', () => {
  test('posts the auction with its settings and tags, and answers its id and first version', async () => {
    const { api, backend } = setupClientAnswering('auction-create-201.json');

    const created = await createAuction(api, NEW_AUCTION);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/api/v1/auctions');
    expect(JSON.parse(backend.onlyCall.body)).toEqual(NEW_AUCTION);
    expect(created).toEqual({ id: ID, etag: '"1"' });
  });

  test('a title another auction has: refused with conflict, in the title’s own sentence', async () => {
    const { api } = setupClientAnswering('auction-create-409-title.json');

    await expect(createAuction(api, NEW_AUCTION)).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      detail: 'An auction with this title already exists',
    });
  });

  test('tags that are no tag names: a violation on the tags, without which one', async () => {
    const { api } = setupClientAnswering('auction-create-400-tags.json');

    const problem = await createAuction(api, {
      ...NEW_AUCTION,
      tags: ['a', 'much too long a tag', 'ok tag'],
    }).catch((thrown: unknown) => thrown);

    expect(isApiProblem(problem) && problem.is('method-argument-not-valid-exception')).toBe(true);
    expect(problem).toMatchObject({
      violations: [
        {
          field: 'tags[]',
          message: 'must be 2 to 10 letters or digits, words separated by single spaces',
        },
        {
          field: 'tags[]',
          message: 'must be 2 to 10 letters or digits, words separated by single spaces',
        },
      ],
    });
  });

  test('a start email less than five minutes ahead: a violation on settings.startEmailLeadAllowed', async () => {
    const { api } = setupClientAnswering('auction-create-400-start-email-lead.json');

    await expect(
      createAuction(api, {
        ...NEW_AUCTION,
        settings: { ...NEW_AUCTION.settings, startEmailLead: 'PT1M' },
      }),
    ).rejects.toMatchObject({
      status: 400,
      violations: [
        {
          field: 'settings.startEmailLeadAllowed',
          message: 'The email about the start comes at the start or at least 5 minutes before it',
        },
      ],
    });
  });
});

describe('changing an auction', () => {
  test('the start email is turned off with null', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-200.json');

    await updateAuction(api, ID, { settings: { startEmailLead: null } }, '"1"');

    expect(JSON.parse(backend.onlyCall.body)).toEqual({ settings: { startEmailLead: null } });
  });

  test('a change that changes nothing: refused with empty-update-request', async () => {
    const { api } = setupClientAnswering('auction-patch-400-empty.json');

    await expect(updateAuction(api, ID, {}, '"8"')).rejects.toMatchObject({
      status: 400,
      code: 'empty-update-request',
      detail: 'Nothing to update, send at least one field to change',
    });
  });

  test('a title another auction has: refused with conflict, as on creating', async () => {
    const { api } = setupClientAnswering('auction-patch-409-title.json');

    await expect(updateAuction(api, ID, { title: 'Taken' }, '"1"')).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      detail: 'An auction with this title already exists',
    });
  });

  test('sends what changes with the version it was read at, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-200.json');

    const written = await updateAuction(api, ID, { description: 'Changed once' }, '"1"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"1"');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ description: 'Changed once' });
    expect(written.etag).toBe('"2"');
  });

  test('a setup that changed since it was read: refused with resource-changed, and no version', async () => {
    const { api } = setupClientAnswering('auction-patch-409-resource-changed.json');

    const problem = await updateAuction(
      api,
      ID,
      { description: 'From the old version' },
      '"1"',
    ).catch((thrown: unknown) => thrown);

    expect(isApiProblem(problem) && problem.is('resource-changed')).toBe(true);
    expect(problem).toMatchObject({ status: 409 });
  });

  test('a published auction: refused with auction-setup-frozen and the platform’s sentence', async () => {
    const { api } = setupClientAnswering('auction-patch-409-setup-frozen.json');

    await expect(updateAuction(api, ID, { description: 'Too late' }, '"4"')).rejects.toMatchObject({
      status: 409,
      code: 'auction-setup-frozen',
      detail: 'Auction update not allowed at this stage',
    });
  });
});
