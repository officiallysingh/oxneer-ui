/** The auctioneers of an auction, against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { listAuctioneerCandidates } from '../auctioneers';
import { updateAuction } from '../basics';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

describe('the users who can be named', () => {
  test('are asked for with the phrases typed, and answered as people', async () => {
    const { api, backend } = setupClientAnswering('auctioneer-candidates-200.json');

    const candidates = await listAuctioneerCandidates(api, ['kiran']);

    expect(backend.onlyCall.path).toBe('/api/v1/auctions/auctioneer-candidates');
    expect(backend.onlyCall.search).toBe('?phrases=kiran');
    expect(candidates).toEqual([
      {
        username: 'kiran.shah',
        emailId: 'kiran.shah@example.com',
        mobileNo: null,
        firstName: 'Kiran',
        lastName: 'Shah',
        profilePictureUrl: null,
        enabled: true,
        deleted: false,
      },
    ]);
  });

  test('without a phrase the query is left out: everyone who can be named', async () => {
    const { api, backend } = setupClientAnswering('auctioneer-candidates-200.json');

    await listAuctioneerCandidates(api);

    expect(backend.onlyCall.search).toBe('');
  });

  test('more than five phrases: refused with a violation', async () => {
    const { api } = setupClientAnswering('auctioneer-candidates-400-phrases.json');

    await expect(
      listAuctioneerCandidates(api, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']),
    ).rejects.toMatchObject({
      status: 400,
      code: 'constraint-violation-exception',
      violations: [{ message: 'size must be between 0 and 5' }],
    });
  });
});

describe('the auctioneers an auction reads back', () => {
  test('are the accounts as they are now: one deleted, one disabled since they were named', async () => {
    const { api } = setupClientAnswering('auction-auctioneers-200.json');

    const { data: auction } = await getAuction(api, ID, []);

    expect(auction.settings?.auctioneers).toEqual(['asha.rao', 'kiran.shah', 'meera.nair']);
    expect(
      (auction.auctioneers ?? []).map(({ username, enabled, deleted }) => ({
        username,
        enabled,
        deleted,
      })),
    ).toEqual([
      { username: 'asha.rao', enabled: true, deleted: true },
      { username: 'kiran.shah', enabled: true, deleted: false },
      { username: 'meera.nair', enabled: false, deleted: false },
    ]);
  });
});

describe('naming someone who cannot be named', () => {
  const naming = (file: string) => {
    const { api } = setupClientAnswering(file);
    return updateAuction(api, ID, { settings: { auctioneers: ['kiran.shah', 'someone'] } }, '"1"');
  };

  test('a deleted or unknown user: auctioneer-not-found, with the username in the sentence', async () => {
    await expect(naming('auctioneers-patch-404-not-found.json')).rejects.toMatchObject({
      status: 404,
      code: 'auctioneer-not-found',
      detail: 'No user dev.menon to name as an auctioneer: give the username of an existing user',
    });
  });

  test('a disabled user: auctioneer-disabled', async () => {
    await expect(naming('auctioneers-patch-409-disabled.json')).rejects.toMatchObject({
      status: 409,
      code: 'auctioneer-disabled',
      detail: "User asha.rao is disabled and can't be named as an auctioneer",
    });
  });

  test('a user without the permissions (a participant): auctioneer-lacks-permission', async () => {
    await expect(naming('auctioneers-patch-409-lacks-permission.json')).rejects.toMatchObject({
      status: 409,
      code: 'auctioneer-lacks-permission',
    });
  });
});
