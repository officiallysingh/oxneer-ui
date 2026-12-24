import type { ReactNode } from 'react';
import {
  ApiProblem,
  deleteUser,
  getUser,
  resetUserPassword,
  updateUser,
  type User,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import { userQueries } from '../userQueries';
import { useUserActions } from '../useUserActions';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getUser: jest.fn(),
  updateUser: jest.fn(),
  deleteUser: jest.fn(),
  resetUserPassword: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const read = jest.mocked(getUser);
const sent = jest.mocked(updateUser);
const deleted = jest.mocked(deleteUser);
const passwordReset = jest.mocked(resetUserPassword);

const ROLE_STAFF = { id: 'role-staff', name: 'staff', label: 'Staff', description: 'Staff' };
const ROLE_AUCTIONS = {
  id: 'role-auctions',
  name: 'auctions.admin',
  label: 'Auctions',
  description: 'Runs auctions',
};

function user(id: string, details: Partial<User> = {}): User {
  return { id, username: id, enabled: true, accountNonLocked: true, ...details } as User;
}

/** The backend holds these users; each is read with a version of its own. */
function backendHolds(...users: User[]) {
  read.mockImplementation((_api, id) => {
    const held = users.find((candidate) => candidate.id === id);
    if (!held) return Promise.reject(NOT_FOUND);
    return Promise.resolve({ data: held, etag: `"version-of-${id}"` });
  });
}

const NOT_FOUND = new ApiProblem({
  status: 404,
  code: 'user-not-found',
  title: 'Not found',
  detail: 'This user was not found',
});
const SELF_DELETE = new ApiProblem({
  status: 403,
  code: 'user-self-delete-not-allowed',
  title: 'Forbidden',
  detail: 'You cannot delete your own account',
});
const ACCESS_DENIED = new ApiProblem({
  status: 403,
  code: 'authorization-denied-exception',
  title: 'Forbidden',
  detail: 'Access Denied',
});

let client: QueryClient;
let saidSuccess: jest.SpyInstance;
let saidError: jest.SpyInstance;
let saidInfo: jest.SpyInstance;
let readAgain: jest.SpyInstance;

beforeEach(() => {
  jest.resetAllMocks();
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  readAgain = jest.spyOn(client, 'invalidateQueries');
  saidSuccess = jest.spyOn(toast, 'success').mockImplementation(() => '');
  saidError = jest.spyOn(toast, 'error').mockImplementation(() => '');
  saidInfo = jest.spyOn(toast, 'info').mockImplementation(() => '');
  sent.mockResolvedValue({ etag: null });
  deleted.mockResolvedValue(undefined as never);
  passwordReset.mockResolvedValue(undefined as never);
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

function openActions() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUserActions(), { wrapper }).result;
}

describe('useUserActions', () => {
  it('reads a user before it changes them, and sends the change with the version of that read', async () => {
    const asha = user('asha');
    backendHolds(asha);
    const actions = openActions();

    await act(() => actions.current.setEnabled([asha], false));

    expect(sent).toHaveBeenCalledWith({}, 'asha', { enabled: false }, '"version-of-asha"');
    expect(saidSuccess).toHaveBeenCalledWith('@asha disabled', expect.anything());
    expect(readAgain).toHaveBeenCalledWith({ queryKey: userQueries.all });
  });

  it('offers to undo a status change, and the undo offers nothing more', async () => {
    const asha = user('asha');
    backendHolds(asha);
    const actions = openActions();
    await act(() => actions.current.setEnabled([asha], false));
    const { action } = saidSuccess.mock.calls[0][1] as { action: { onClick: () => void } };

    await act(async () => action.onClick());

    expect(sent).toHaveBeenLastCalledWith({}, 'asha', { enabled: true }, '"version-of-asha"');
    expect(saidSuccess).toHaveBeenLastCalledWith('@asha enabled', undefined);
  });

  it('unlocks with the backend’s own word for it', async () => {
    const lata = user('lata', { accountNonLocked: false });
    backendHolds(lata);
    const actions = openActions();

    await act(() => actions.current.unlock(lata));

    expect(sent).toHaveBeenCalledWith({}, 'lata', { unlock: true }, '"version-of-lata"');
    expect(saidSuccess).toHaveBeenCalledWith('@lata unlocked');
  });

  it('adds a role to the roles a user has now, not to those the row showed', async () => {
    const asShown = user('asha', { roles: [] });
    backendHolds(user('asha', { roles: [ROLE_STAFF] }));
    const actions = openActions();

    await act(() => actions.current.assignRole([asShown], ROLE_AUCTIONS));

    expect(sent).toHaveBeenCalledWith(
      {},
      'asha',
      { roles: ['role-staff', 'role-auctions'] },
      '"version-of-asha"',
    );
    expect(saidSuccess).toHaveBeenCalledWith('Auctions assigned to @asha');
  });

  it('sends nothing for users who have the role already', async () => {
    const asha = user('asha', { roles: [ROLE_AUCTIONS] });
    const actions = openActions();

    await act(() => actions.current.assignRole([asha], ROLE_AUCTIONS));

    expect(read).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
    expect(saidInfo).toHaveBeenCalledWith('Everyone selected already has Auctions');
  });

  it('says a refusal in the backend’s sentence, and no success', async () => {
    const asha = user('asha');
    deleted.mockRejectedValue(SELF_DELETE);
    const actions = openActions();

    let wasDeleted = true;
    await act(async () => {
      wasDeleted = await actions.current.deleteUser(asha);
    });

    expect(wasDeleted).toBe(false);
    expect(saidError).toHaveBeenCalledWith('You cannot delete your own account');
    expect(saidSuccess).not.toHaveBeenCalled();
  });

  it('counts the users a bulk change did not reach, and names those it did', async () => {
    const asha = user('asha');
    const gone = user('gone');
    const bina = user('bina');
    backendHolds(asha, bina);
    const actions = openActions();

    await act(() => actions.current.setEnabled([asha, gone, bina], false));

    expect(saidError).toHaveBeenCalledWith('1 user could not be changed. Try again.');
    expect(saidSuccess).toHaveBeenCalledWith('2 users disabled', expect.anything());
  });

  it('leaves to the app what the app tells itself: a lost permission is not said twice', async () => {
    const asha = user('asha');
    passwordReset.mockRejectedValue(ACCESS_DENIED);
    const actions = openActions();

    let mailed = true;
    await act(async () => {
      mailed = await actions.current.resetPassword(asha);
    });

    expect(mailed).toBe(false);
    expect(saidError).not.toHaveBeenCalled();
    expect(saidSuccess).not.toHaveBeenCalled();
  });

  it('does not count into a bulk change’s failures what the app tells itself', async () => {
    const asha = user('asha');
    const bina = user('bina');
    backendHolds(asha, bina);
    sent.mockRejectedValue(ACCESS_DENIED);
    const actions = openActions();

    await act(() => actions.current.setEnabled([asha, bina], false));

    expect(saidError).not.toHaveBeenCalled();
    expect(saidSuccess).not.toHaveBeenCalled();
  });

  it('answers true when the password was mailed and when the user was deleted', async () => {
    const asha = user('asha');
    const actions = openActions();

    let mailed = false;
    let wasDeleted = false;
    await act(async () => {
      mailed = await actions.current.resetPassword(asha);
      wasDeleted = await actions.current.deleteUser(asha);
    });

    expect(mailed).toBe(true);
    expect(wasDeleted).toBe(true);
    expect(passwordReset).toHaveBeenCalledWith({}, 'asha');
    expect(deleted).toHaveBeenCalledWith({}, 'asha');
    expect(saidSuccess).toHaveBeenCalledWith('A new password was emailed to @asha');
    expect(saidSuccess).toHaveBeenCalledWith('@asha deleted');
  });

  it('marks a user as busy while their action runs', async () => {
    const asha = user('asha');
    let finish: () => void = () => undefined;
    passwordReset.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve(undefined as never);
      }),
    );
    const actions = openActions();

    let running: Promise<boolean> = Promise.resolve(false);
    act(() => {
      running = actions.current.resetPassword(asha);
    });
    expect(actions.current.busyIds.has('asha')).toBe(true);

    await act(async () => {
      finish();
      await running;
    });
    expect(actions.current.busyIds.has('asha')).toBe(false);
  });
});
