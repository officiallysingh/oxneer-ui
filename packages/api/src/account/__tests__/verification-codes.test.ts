/** The codes that prove an email, against the answers recorded from the backend. */
import { sendVerificationCode, verifyEmailCode } from '../verification-codes';
import { accountClientAnswering } from './recorded';

describe('sendVerificationCode', () => {
  test('asks for a code to the email, without a session', async () => {
    const { api, backend } = accountClientAnswering('verification-generate-200.json');

    await sendVerificationCode(api, 'asha.rao@example.com');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/api/v1/verification-codes/generate');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ subject: 'asha.rao@example.com' });
  });

  test.each([
    ['verification-generate-429-too-early.json', 429, 'verification-code-regeneration-too-early'],
    ['verification-generate-400-mobile.json', 400, 'code-by-sms-not-available'],
  ])('throws the refusal of %s', async (file, status, code) => {
    const { api } = accountClientAnswering(file);

    await expect(sendVerificationCode(api, 'asha.rao@example.com')).rejects.toMatchObject({
      status,
      code,
    });
  });
});

describe('verifyEmailCode', () => {
  test('sends the email and the code', async () => {
    const { api, backend } = accountClientAnswering('verification-verify-200-account.json');

    await verifyEmailCode(api, { email: 'asha.rao@example.com', code: '482913' });

    expect(backend.onlyCall.path).toBe('/api/v1/verification-codes/verify');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      subject: 'asha.rao@example.com',
      code: '482913',
    });
  });

  test('an email of an account is verified, and there is no ticket: the person signs in', async () => {
    const { api } = accountClientAnswering('verification-verify-200-account.json');

    const proof = await verifyEmailCode(api, { email: 'asha.rao@example.com', code: '482913' });

    expect(proof).toEqual({ registrationTicket: null });
  });

  test('an email without an account is proven with a ticket for the registration', async () => {
    const { api } = accountClientAnswering('verification-verify-200-no-account.json');

    const proof = await verifyEmailCode(api, { email: 'new.person@example.com', code: '482913' });

    expect(proof).toEqual({
      registrationTicket: 'pV3nRegistrationTicketOf43CharactersAsRecorded0',
    });
  });

  test.each([
    ['verification-verify-401-invalid.json', 401, 'invalid-verification-code'],
    ['verification-verify-429-too-many-attempts.json', 429, 'verification-code-too-many-attempts'],
  ])('throws the refusal of %s', async (file, status, code) => {
    const { api } = accountClientAnswering(file);

    const call = verifyEmailCode(api, { email: 'asha.rao@example.com', code: '000000' });

    await expect(call).rejects.toMatchObject({ status, code });
  });
});
