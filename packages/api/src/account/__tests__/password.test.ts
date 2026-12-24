/** A forgotten password, against the answers recorded from the backend. */
import { recoverPassword, sendPasswordRecoveryCode } from '../password';
import { accountClientAnswering } from './recorded';

const RECOVERY = { loginName: 'asha.rao@example.com', code: '482913', newPassword: 'Example1' };

describe('sendPasswordRecoveryCode', () => {
  test('asks for a code for the login name, and answers the platform’s one sentence', async () => {
    const { api, backend } = accountClientAnswering('recovery-code-202.json');

    const answer = await sendPasswordRecoveryCode(api, 'asha.rao@example.com');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/api/v1/users/password-recovery/code');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ loginName: 'asha.rao@example.com' });
    expect(answer).toBe(
      'If this username or email has an account, a code to set a new password was sent to its email',
    );
  });

  test('a code asked for within the minute is the 429 of the sign-in codes', async () => {
    const { api } = accountClientAnswering('recovery-code-429-too-early.json');

    await expect(sendPasswordRecoveryCode(api, 'asha.rao')).rejects.toMatchObject({
      status: 429,
      code: 'otp-regeneration-too-early',
    });
  });

  test('a blank login name is refused at its field', async () => {
    const { api } = accountClientAnswering('recovery-code-400-blank.json');

    const refusal = await sendPasswordRecoveryCode(api, ' ').catch((problem) => problem);

    expect(refusal.violations).toEqual([
      expect.objectContaining({
        field: 'loginName',
        message: 'Your username or email is required',
      }),
    ]);
  });
});

describe('recoverPassword', () => {
  test('sends the login name, the code and the new password, and answers the platform’s sentence', async () => {
    const { api, backend } = accountClientAnswering('recovery-200.json');

    const answer = await recoverPassword(api, RECOVERY);

    expect(backend.onlyCall.path).toBe('/api/v1/users/password-recovery');
    expect(JSON.parse(backend.onlyCall.body)).toEqual(RECOVERY);
    expect(answer).toBe('Password changed successfully. Sign in with your new password');
  });

  test.each([
    ['recovery-400-code-invalid.json', 400, 'password-recovery-code-invalid'],
    ['recovery-429-too-many-attempts.json', 429, 'otp-too-many-attempts'],
  ])('throws the refusal of %s', async (file, status, code) => {
    const { api } = accountClientAnswering(file);

    await expect(recoverPassword(api, RECOVERY)).rejects.toMatchObject({ status, code });
  });

  test('a broken rule comes with its field and the platform’s words', async () => {
    const { api } = accountClientAnswering('recovery-400-not-valid.json');

    const refusal = await recoverPassword(api, { ...RECOVERY, code: '' }).catch(
      (problem) => problem,
    );

    const fields = refusal.violations.map((violation: { field: string }) => violation.field);
    expect(fields.sort()).toEqual(['code', 'newPassword']);
  });
});
