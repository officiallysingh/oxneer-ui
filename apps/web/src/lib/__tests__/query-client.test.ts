import { problemOfAnswer, problemOfNoAnswer, type ApiProblem } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast } from '@oxneer/ui';
import { MutationObserver, QueryObserver, type QueryClient } from '@tanstack/react-query';

import type { ProblemRoutes } from '../problem-routing';
import {
  browserProblemRoutes,
  createQueryClient,
  endSessionHere,
  SESSION_KEY,
  takeSignInNotice,
} from '../query-client';

function recordedProblem(file: string): ApiProblem {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

const sessionEnded = () => recordedProblem('186-session-replaced.json');
const notSignedIn = () => recordedProblem('189-me-not-signed-in.json');
const accessDenied = () => recordedProblem('182-forbidden-users.json');

function appRoutes(): jest.Mocked<ProblemRoutes> {
  return {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
}

/** Lets the reads that were just started, and their answers, go through. */
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Reads once and gives the error the read ended with, or null. */
async function errorOfRead(
  client: QueryClient,
  queryFn: () => Promise<unknown>,
  meta?: { handles: ['insufficient-authentication-exception'] },
): Promise<unknown> {
  // The pause between two tries is not what these tests are about.
  const read = client.fetchQuery({ queryKey: ['read'], queryFn, meta, retryDelay: 0 });
  return read.then(
    () => null,
    (error: unknown) => error,
  );
}

describe('the query client', () => {
  test('routes the problem of a failed read, and the read still fails', async () => {
    const routes = appRoutes();
    const client = createQueryClient(() => routes);

    const error = await errorOfRead(client, () => Promise.reject(sessionEnded()));

    expect(routes.sessionEnded).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({ code: 'unauthorized' });
  });

  test('leaves a problem to the read that says it handles it', async () => {
    const routes = appRoutes();
    const client = createQueryClient(() => routes);

    const error = await errorOfRead(client, () => Promise.reject(notSignedIn()), {
      handles: ['insufficient-authentication-exception'],
    });

    expect(routes.notSignedIn).not.toHaveBeenCalled();
    expect(error).toMatchObject({ code: 'insufficient-authentication-exception' });
  });

  test('routes the problem of a failed change', async () => {
    const routes = appRoutes();
    const client = createQueryClient(() => routes);
    const change = new MutationObserver(client, {
      mutationFn: () => Promise.reject(accessDenied()),
    });

    await change.mutate().catch(() => undefined);

    expect(routes.accessDenied).toHaveBeenCalledTimes(1);
  });

  test('never repeats a read the backend answered', async () => {
    const client = createQueryClient(appRoutes);
    const read = jest.fn(() => Promise.reject(recordedProblem('176-user-patch-stale.json')));

    await errorOfRead(client, read);

    expect(read).toHaveBeenCalledTimes(1);
  });

  test('tries a read that got no answer twice more, then gives up', async () => {
    const client = createQueryClient(appRoutes);
    const read = jest.fn(() => Promise.reject(problemOfNoAnswer()));

    const error = await errorOfRead(client, read);

    expect(read).toHaveBeenCalledTimes(3);
    expect(error).toMatchObject({ code: 'network-error' });
  });

  test('never repeats a change, answered or not', async () => {
    const client = createQueryClient(appRoutes);
    const send = jest.fn(() => Promise.reject(problemOfNoAnswer()));
    const change = new MutationObserver(client, { mutationFn: send });

    await change.mutate().catch(() => undefined);

    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('what the routed problems do in the browser', () => {
  let client: QueryClient;
  let navigate: jest.Mock;
  let routes: ProblemRoutes;

  beforeEach(() => {
    client = createQueryClient(appRoutes);
    navigate = jest.fn();
    routes = browserProblemRoutes(client, navigate);
    window.history.replaceState(null, '', '/admin/users?enabled=true');
    window.sessionStorage.clear();
  });

  test('a session that ended: the cache is emptied, the reason kept, and the page is sign-in', () => {
    client.setQueryData(['users'], ['someone else’s data']);

    routes.sessionEnded('Session expired: you signed in from another device');

    expect(client.getQueryData(['users'])).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fadmin%2Fusers%3Fenabled%3Dtrue');
    expect(takeSignInNotice()).toBe('Session expired: you signed in from another device');
  });

  test('an end the app knows of itself: nobody is signed in, and sign-in will say why', () => {
    client.setQueryData(SESSION_KEY, { username: 'changed their password' });
    client.setQueryData(['users'], ['their data']);

    endSessionHere(client, 'Password changed. Sign in again.');

    expect(client.getQueryData(SESSION_KEY)).toBeNull();
    expect(client.getQueryData(['users'])).toBeUndefined();
    expect(takeSignInNotice()).toBe('Password changed. Sign in again.');
  });

  test('the reason is shown once', () => {
    routes.sessionEnded('Session expired');
    takeSignInNotice();

    expect(takeSignInNotice()).toBeNull();
  });

  test('not signed in: sign-in, with the page to come back to and no reason', () => {
    routes.notSignedIn();

    expect(navigate).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fadmin%2Fusers%3Fenabled%3Dtrue');
    expect(takeSignInNotice()).toBeNull();
  });

  test('not signed in: the user the cache still holds is forgotten, with what was read for them', () => {
    // Signed out in another tab: the session read here is a minute fresh and still names the user.
    // The sign-in page sends a signed-in person back where they came from, so it must not see one.
    client.setQueryData(SESSION_KEY, { username: 'gone' });
    client.setQueryData(['users'], ['their data']);

    routes.notSignedIn();

    expect(client.getQueryData(SESSION_KEY)).toBeNull();
    expect(client.getQueryData(['users'])).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fadmin%2Fusers%3Fenabled%3Dtrue');
  });

  test('a mailed password: the change-password page', () => {
    routes.passwordChangeRequired();

    expect(navigate).toHaveBeenCalledWith('/change-password');
  });

  test('no permission: a message, and the session is read again', async () => {
    const said = jest.spyOn(toast, 'error').mockImplementation(() => '');
    const readSession = jest.fn(() => Promise.resolve({ permissions: [] }));
    const session = new QueryObserver(client, { queryKey: SESSION_KEY, queryFn: readSession });
    const stop = session.subscribe(() => undefined);
    await settle();
    readSession.mockClear();

    routes.accessDenied();
    await settle();

    expect(said).toHaveBeenCalledWith('You don’t have permission for this', expect.anything());
    expect(readSession).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    stop();
    said.mockRestore();
  });

  test('two changes at the same moment: a message, and what is shown is read again', async () => {
    const said = jest.spyOn(toast, 'error').mockImplementation(() => '');
    const read = jest.fn(() => Promise.resolve('fresh'));
    const shown = new QueryObserver(client, { queryKey: ['users', 'list'], queryFn: read });
    const stop = shown.subscribe(() => undefined);
    await settle();
    read.mockClear();

    routes.changedAtTheSameMoment();
    await settle();

    expect(said).toHaveBeenCalledWith(
      'Someone changed this at the same moment. Try again.',
      expect.anything(),
    );
    expect(read).toHaveBeenCalledTimes(1);
    stop();
    said.mockRestore();
  });
});
