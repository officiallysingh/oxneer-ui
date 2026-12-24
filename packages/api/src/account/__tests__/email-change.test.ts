/** A person's change of their own email, against the answers recorded from the backend. */
import { askForEmailChange, confirmEmailChange, withdrawEmailChange } from '../email-change';
import { accountClientAnswering } from './recorded';

const VERIFICATION = '/api/v1/users/me/email/verification';

describe('asking for the change and withdrawing it', () => {
  test('the new address is saved on the person’s own account', async () => {
    const { api, backend } = accountClientAnswering('profile-200.json');

    await askForEmailChange(api, 'asha.new@example.com');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe('/api/v1/users/me');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ emailId: 'asha.new@example.com' });
  });

  test('a waiting change is withdrawn by saving the account’s own email', async () => {
    const { api, backend } = accountClientAnswering('profile-200.json');

    await withdrawEmailChange(api, 'asha.rao@example.com');

    expect(JSON.parse(backend.onlyCall.body)).toEqual({ emailId: 'asha.rao@example.com' });
  });
});

describe('confirmEmailChange', () => {
  test('sends the code alone and answers the platform’s sentence', async () => {
    const { api, backend } = accountClientAnswering('email-verification-200.json');

    const sentence = await confirmEmailChange(api, '482913');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(VERIFICATION);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ code: '482913' });
    expect(sentence).toBe('Email changed successfully. Sign in again with your new email');
  });

  test('a wrong code is a 401 of the code, not of the session', async () => {
    const { api } = accountClientAnswering('email-verification-401-invalid.json');

    await expect(confirmEmailChange(api, '000000')).rejects.toMatchObject({
      status: 401,
      code: 'invalid-verification-code',
    });
  });

  test.each([
    ['email-verification-409-not-pending.json', 'email-change-not-pending'],
    ['email-verification-409-address-taken.json', 'email-change-address-taken'],
  ])('%s is a conflict with a code of its own', async (file, code) => {
    const { api } = accountClientAnswering(file);

    await expect(confirmEmailChange(api, '482913')).rejects.toMatchObject({ status: 409, code });
  });

  test('the fifth wrong code blocks the address, in the platform’s sentence', async () => {
    const { api } = accountClientAnswering('email-verification-429-too-many-attempts.json');

    await expect(confirmEmailChange(api, '000000')).rejects.toMatchObject({
      status: 429,
      code: 'verification-code-too-many-attempts',
      detail: 'Too many unsuccessful attempts. Please retry after 1 Hour',
    });
  });

  test('a blank code is refused at its field', async () => {
    const { api } = accountClientAnswering('email-verification-400-blank.json');

    const refusal = await confirmEmailChange(api, '').catch((problem) => problem);

    expect(refusal.violations).toEqual([expect.objectContaining({ field: 'code' })]);
  });
});
