/**
 * The endpoint functions against the running backend, as an administrator uses them on the Users
 * screen and on the auction list. Run with `npm run test:live -w @oxneer/api`.
 */
import { getAuction, listAuctions, listAuctionsNeedingAttention } from '../auctions';
import { getSession, signIn, signOut } from '../session';
import {
  createUser,
  deleteUser,
  getUser,
  isUserAvailable,
  listUsers,
  resetUserPassword,
  updateUser,
} from '../users';
import { newSession, seedAdmin, uniqueName } from '../testing/backend';

const { api } = newSession();
const username = uniqueName('live');
let userId: string;

beforeAll(async () => {
  await signIn(api, seedAdmin());
});

afterAll(async () => {
  await signOut(api);
});

describe('the session', () => {
  test('getSession names the signed-in user and what they may do', async () => {
    const session = await getSession(api);

    expect(session.username).toBe(seedAdmin().username);
    expect(session.permissions).toEqual(['platform.superadmin']);
  });
});

describe('a user, from create to delete', () => {
  test('a free username is available', async () => {
    expect(await isUserAvailable(api, { username })).toBe(true);
  });

  test('createUser answers the id', async () => {
    const { data: roles } = await api.GET('/api/v1/roles');
    const auctionsAdmin = roles?.find((role) => role.name === 'auctions.admin');

    const created = await createUser(api, {
      username,
      emailId: `${username}@oxneer.test`,
      firstName: 'Live',
      lastName: 'Test',
      // A role is given by its id; a name is refused with 404 `role-not-found`.
      roles: [auctionsAdmin?.id ?? ''],
    });

    expect(created.id).toEqual(expect.any(String));
    userId = created.id ?? '';
  });

  test('the username is then taken', async () => {
    expect(await isUserAvailable(api, { username })).toBe(false);
  });

  test('listUsers finds the user by a phrase, sorted by an allowed property', async () => {
    const page = await listUsers(api, { phrases: [username], sort: ['username,asc'], size: 5 });

    expect(page.page.totalRecords).toBe(1);
    expect(page.content[0]?.username).toBe(username);
    expect(page.content[0]?.roles?.map((role) => role.name)).toEqual(['auctions.admin']);
    expect(page.content[0]?.permissions).toEqual(expect.any(Array));
  });

  test('listUsers refuses a property the list does not sort by', async () => {
    const call = listUsers(api, { sort: ['createdAt,desc'] });

    await expect(call).rejects.toMatchObject({ status: 400, code: 'invalid-sort-property' });
  });

  test('a user is read, changed with its ETag, and the stale ETag is refused', async () => {
    const opened = await getUser(api, userId);
    expect(opened.data.firstName).toBe('Live');

    const saved = await updateUser(api, userId, { firstName: 'Changed' }, opened.etag);

    expect(saved.etag).toEqual(expect.any(String));
    expect(saved.etag).not.toBe(opened.etag);
    expect((await getUser(api, userId)).data.firstName).toBe('Changed');

    const tooLate = updateUser(api, userId, { firstName: 'Too late' }, opened.etag);

    await expect(tooLate).rejects.toMatchObject({
      name: 'ApiProblem',
      status: 409,
      code: 'resource-changed',
    });
  });

  test('the version a change answers is the one the next change needs', async () => {
    const opened = await getUser(api, userId);
    const first = await updateUser(api, userId, { lastName: 'Once' }, opened.etag);

    const second = await updateUser(api, userId, { lastName: 'Twice' }, first.etag ?? '');

    expect(second.etag).not.toBe(first.etag);
  });

  test('resetUserPassword and deleteUser succeed; the deleted user is not found', async () => {
    await resetUserPassword(api, userId);
    await deleteUser(api, userId);

    await expect(getUser(api, userId)).rejects.toMatchObject({ status: 404 });
  });
});

describe('auctions', () => {
  test('listAuctions answers a page, also when it is empty', async () => {
    const page = await listAuctions(api, { size: 5 }, ['unit']);

    expect(page.content).toEqual(expect.any(Array));
    expect(page.page.totalRecords).toBeGreaterThanOrEqual(page.content.length);
  });

  test('listAuctionsNeedingAttention answers a list', async () => {
    expect(await listAuctionsNeedingAttention(api)).toEqual(expect.any(Array));
  });

  test('getAuction of an unknown id is a 404 problem', async () => {
    const call = getAuction(api, '000000000000000000000000');

    await expect(call).rejects.toMatchObject({ status: 404, code: 'auction-not-found' });
  });
});
