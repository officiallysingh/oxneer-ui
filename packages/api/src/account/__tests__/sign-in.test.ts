/** Signing in with a one-time code, against the answers recorded from the backend. */
import { sendSignInCode, signInWithCode } from '../sign-in';
import { accountClientAnswering } from './recorded';

describe('sendSignInCode', () => {
  test('asks for a code with the login name as a form', async () => {
    const { api, backend } = accountClientAnswering('otp-generate-202.json');

    await sendSignInCode(api, 'asha.rao@example.com');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/otp/generate');
    expect(backend.onlyCall.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(backend.onlyCall.body).toBe('username=asha.rao%40example.com');
    // A change like any other: it carries the CSRF token.
    expect(backend.onlyCall.headers.get('X-XSRF-TOKEN')).toBe('token');
  });

  test('throws the 429 of a code asked for too soon, with the backend’s sentence', async () => {
    const { api } = accountClientAnswering('otp-generate-429-too-early.json');

    await expect(sendSignInCode(api, 'asha.rao')).rejects.toMatchObject({
      status: 429,
      code: 'otp-regeneration-too-early',
      detail: 'An OTP was sent recently. You can request a new one after 1 Minute',
    });
  });

  test('throws the 400 of a mobile number: no code goes to one', async () => {
    const { api } = accountClientAnswering('otp-generate-400-mobile.json');

    await expect(sendSignInCode(api, '9876543210')).rejects.toMatchObject({
      status: 400,
      code: 'code-by-sms-not-available',
    });
  });
});

describe('signInWithCode', () => {
  test('signs in with the login name and the code as a form', async () => {
    const { api, backend } = accountClientAnswering('otp-login-200.json');

    const answer = await signInWithCode(api, { username: 'asha.rao', code: '482913' });

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/login/otp');
    expect(backend.onlyCall.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(backend.onlyCall.body).toBe('username=asha.rao&otp=482913');
    expect(answer).toEqual({
      authenticationMode: 'OTP_LOGIN',
      authenticated: true,
      username: 'asha.rao',
      promptChangePassword: false,
    });
  });

  test.each([
    ['otp-login-401-invalid.json', 401, 'invalid-otp'],
    ['otp-login-401-email-not-verified.json', 401, 'email-id-not-verified-exception'],
    ['otp-login-429-too-many-attempts.json', 429, 'otp-too-many-attempts'],
  ])('throws the refusal of %s', async (file, status, code) => {
    const { api } = accountClientAnswering(file);

    const call = signInWithCode(api, { username: 'asha.rao', code: '000000' });

    await expect(call).rejects.toMatchObject({ status, code });
  });
});
