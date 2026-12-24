import { ApiProblem } from '@oxneer/api';

import { SessionNotKept } from '@/components/auth/session-not-kept';

import { sentenceOfFailedSignIn } from '../sign-in-errors';

function problem(status: number, code: string, detail: string): ApiProblem {
  return new ApiProblem({ status, code, title: 'Refused', detail });
}

describe('sentenceOfFailedSignIn', () => {
  test('nothing failed, nothing to say', () => {
    expect(sentenceOfFailedSignIn(null)).toBeNull();
  });

  test('a refused sign-in has the page’s sentence', () => {
    expect(sentenceOfFailedSignIn(problem(401, 'locked-exception', 'User account is locked'))).toBe(
      'This account is locked. Contact your administrator.',
    );
  });

  test('a refused code has the sentence of a code, before that of a sign-in', () => {
    expect(sentenceOfFailedSignIn(problem(401, 'invalid-otp', 'Invalid OTP'))).toBe(
      'That code is not right. Check the email and try again.',
    );
  });

  test('an unverified email says nothing here: the verification screen does', () => {
    const unverified = problem(
      401,
      'email-id-not-verified-exception',
      'Your email address is not verified.',
    );
    expect(sentenceOfFailedSignIn(unverified)).toBeNull();
  });

  test('a problem the app routes itself is not told twice', () => {
    const sessionEnded = problem(401, 'unauthorized', 'Session expired');
    expect(sentenceOfFailedSignIn(sessionEnded)).toBeNull();
  });

  test('a browser that kept no session is told so', () => {
    expect(sentenceOfFailedSignIn(new SessionNotKept())).toMatch(/did not keep the session/);
  });

  test('anything else is a failed sign-in, to try again', () => {
    expect(sentenceOfFailedSignIn(new TypeError('fetch failed'))).toBe(
      'Sign-in failed. Try again.',
    );
  });
});
