import { ApiProblem } from '@oxneer/api';

import { isAskedTooSoon, sentenceOfCodeProblem, sentenceOfFailedCode } from '../code-problems';

function problem(status: number, code: string, detail: string): ApiProblem {
  return new ApiProblem({ status, code, title: 'Refused', detail });
}

describe('sentenceOfCodeProblem', () => {
  test.each([
    ['invalid-otp', 'Invalid OTP'],
    ['invalid-verification-code', 'Invalid verification code'],
  ])('a wrong code (%s) is "not right"', (code, detail) => {
    expect(sentenceOfCodeProblem(problem(401, code, detail))).toBe(
      'That code is not right. Check the email and try again.',
    );
  });

  test.each([
    ['otp-expired', 'OTP has expired. Please generate a new one'],
    ['verification-code-expired', 'Verification code has expired'],
  ])('an expired code (%s) asks for a new one', (code, detail) => {
    expect(sentenceOfCodeProblem(problem(401, code, detail))).toBe(
      'This code has expired. Send a new one.',
    );
  });

  test('a mobile number is told that codes go to an email only', () => {
    const refused = problem(
      400,
      'code-by-sms-not-available',
      "Codes and sign-in links can't be sent to a mobile number yet. Use an email address instead",
    );
    expect(sentenceOfCodeProblem(refused)).toBe(
      'Codes are sent by email only. Enter your username or email.',
    );
  });

  test.each([
    [
      'otp-regeneration-too-early',
      'An OTP was sent recently. You can request a new one after 1 Minute',
    ],
    [
      'otp-generation-limit-exhausted',
      'You have exhausted the OTP generation limit. Please retry after 1 Hour',
    ],
    ['otp-too-many-attempts', 'Too many unsuccessful attempts. Please retry after 1 Hour'],
    [
      'verification-code-too-many-attempts',
      'Too many unsuccessful attempts. Please retry after 1 Hour',
    ],
  ])('a wait (%s) is told in the platform’s words, which name the time', (code, detail) => {
    expect(sentenceOfCodeProblem(problem(429, code, detail))).toBe(detail);
  });

  test('anything else is not this module’s to word', () => {
    expect(
      sentenceOfCodeProblem(problem(401, 'disabled-exception', 'User is disabled')),
    ).toBeNull();
  });
});

describe('isAskedTooSoon', () => {
  test('a code asked for within the minute, of either kind', () => {
    expect(isAskedTooSoon(problem(429, 'otp-regeneration-too-early', '…'))).toBe(true);
    expect(isAskedTooSoon(problem(429, 'verification-code-regeneration-too-early', '…'))).toBe(
      true,
    );
  });

  test('no other refusal', () => {
    expect(isAskedTooSoon(problem(429, 'otp-too-many-attempts', '…'))).toBe(false);
    expect(isAskedTooSoon(new Error('no connection'))).toBe(false);
  });
});

describe('sentenceOfFailedCode', () => {
  test('nothing failed, nothing to say', () => {
    expect(sentenceOfFailedCode(null)).toBeNull();
  });

  test('a refused code has the page’s sentence', () => {
    const wrong = problem(401, 'invalid-verification-code', 'Invalid verification code');
    expect(sentenceOfFailedCode(wrong)).toBe(
      'That code is not right. Check the email and try again.',
    );
  });

  test('a refusal the page has no words for is told in the platform’s', () => {
    const unknown = problem(400, 'verification-code-subject-unknown', 'Nobody has this address');
    expect(sentenceOfFailedCode(unknown)).toBe('Nobody has this address');
  });

  test('a failure that is no answer of the platform asks to try again', () => {
    expect(sentenceOfFailedCode(new TypeError('fetch failed'))).toBe(
      'That did not work. Try again.',
    );
  });
});
