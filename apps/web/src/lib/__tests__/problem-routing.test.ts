import { problemOfAnswer, problemOfNoAnswer, type ApiProblem } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { isRoutedProblem, routeProblem, type ProblemRoutes } from '../problem-routing';

function recordedProblem(file: string): ApiProblem {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

function problemWithCode(status: number, code: string): ApiProblem {
  return problemOfAnswer(status, { code, title: code, detail: `About ${code}` });
}

function routes(): jest.Mocked<ProblemRoutes> {
  return {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
}

describe('routeProblem', () => {
  test('a session that ended goes to sign-in with the backend’s reason', () => {
    const app = routes();

    const routed = routeProblem(recordedProblem('186-session-replaced.json'), app);

    expect(routed).toBe(true);
    expect(app.sessionEnded).toHaveBeenCalledWith(
      'Session expired: you signed in from another device or browser, or your account was changed',
    );
  });

  test('a call without a session goes to sign-in', () => {
    const app = routes();

    routeProblem(recordedProblem('189-me-not-signed-in.json'), app);

    expect(app.notSignedIn).toHaveBeenCalledTimes(1);
    expect(app.sessionEnded).not.toHaveBeenCalled();
  });

  test('a mailed password must be changed first', () => {
    const app = routes();

    routeProblem(problemWithCode(403, 'password-change-required-exception'), app);

    expect(app.passwordChangeRequired).toHaveBeenCalledTimes(1);
  });

  test('a missing permission is told', () => {
    const app = routes();

    routeProblem(recordedProblem('182-forbidden-users.json'), app);

    expect(app.accessDenied).toHaveBeenCalledTimes(1);
  });

  test.each(['concurrency-failure-exception', 'optimistic-locking-failure-exception'])(
    '%s is two changes at the same moment',
    (code) => {
      const app = routes();

      routeProblem(problemWithCode(409, code), app);

      expect(app.changedAtTheSameMoment).toHaveBeenCalledTimes(1);
    },
  );

  test('a problem of a screen is left to the screen', () => {
    const app = routes();
    const left = [
      recordedProblem('176-user-patch-stale.json'), // resource-changed
      recordedProblem('178-user-patch-invalid.json'), // violations
      recordedProblem('187-login-probe-aucjduig.json'), // bad credentials
      recordedProblem('190-change-without-csrf-token.json'),
      problemOfNoAnswer(),
      new Error('a bug'),
    ];

    const routed = left.map((error) => routeProblem(error, app));

    expect(routed).toEqual(left.map(() => false));
    for (const route of Object.values(app)) expect(route).not.toHaveBeenCalled();
  });

  test('a call that handles a code itself keeps it', () => {
    const app = routes();
    const notSignedIn = recordedProblem('189-me-not-signed-in.json');

    const routed = routeProblem(notSignedIn, app, ['insufficient-authentication-exception']);

    expect(routed).toBe(false);
    expect(app.notSignedIn).not.toHaveBeenCalled();
  });

  test('a call that handles one code still has the others routed', () => {
    const app = routes();
    const sessionEnded = recordedProblem('186-session-replaced.json');

    routeProblem(sessionEnded, app, ['insufficient-authentication-exception']);

    expect(app.sessionEnded).toHaveBeenCalledTimes(1);
  });
});

describe('isRoutedProblem', () => {
  test('tells a screen what it must not show itself', () => {
    expect(isRoutedProblem(recordedProblem('182-forbidden-users.json'))).toBe(true);
    expect(isRoutedProblem(recordedProblem('176-user-patch-stale.json'))).toBe(false);
    expect(isRoutedProblem(new Error('a bug'))).toBe(false);
  });
});
