import { ApiProblem } from '@oxneer/api';

import { isEmailNotVerified, sentenceOfRefusedSignIn } from '../sign-in-refusal';

/** A refused sign-in as the backend answers it: 401 with a code and its own sentence. */
function refusal(code: string, detail: string): ApiProblem {
  return new ApiProblem({ status: 401, code, title: 'Unauthorized', detail });
}

describe('sentenceOfRefusedSignIn', () => {
  test.each([
    [
      'bad-credentials-exception',
      'Bad credentials',
      'Invalid credentials. Check what you typed and try again.',
    ],
    [
      'disabled-exception',
      'User is disabled',
      'This account is disabled. Contact your administrator.',
    ],
    [
      'locked-exception',
      'User account is locked',
      'This account is locked. Contact your administrator.',
    ],
    [
      'account-expired-exception',
      'User account has expired',
      'This account has expired. Contact your administrator.',
    ],
    [
      'credentials-expired-exception',
      'User credentials have expired',
      'Your password has expired. Contact your administrator.',
    ],
  ])('%s has its own sentence', (code, detail, sentence) => {
    expect(sentenceOfRefusedSignIn(refusal(code, detail))).toBe(sentence);
  });

  test('a wrong password never says which of the two was wrong', () => {
    const sentence = sentenceOfRefusedSignIn(
      refusal('bad-credentials-exception', 'Bad credentials'),
    );
    expect(sentence).not.toMatch(/password|username|login name/i);
  });

  test('a refusal the page does not know is told in the backend’s own words', () => {
    const problem = refusal('something-new', 'Sign-in is closed for an hour');
    expect(sentenceOfRefusedSignIn(problem)).toBe('Sign-in is closed for an hour');
  });
});

describe('isEmailNotVerified', () => {
  test('the password was right and the email is not verified', () => {
    const problem = refusal(
      'email-id-not-verified-exception',
      'Your email address is not verified.',
    );
    expect(isEmailNotVerified(problem)).toBe(true);
  });

  test('no other refusal, and nothing that is no refusal', () => {
    expect(isEmailNotVerified(refusal('bad-credentials-exception', 'Bad credentials'))).toBe(false);
    expect(isEmailNotVerified(new Error('no connection'))).toBe(false);
    expect(isEmailNotVerified(null)).toBe(false);
  });
});
