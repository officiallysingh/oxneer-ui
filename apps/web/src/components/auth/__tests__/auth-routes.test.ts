import { AUTH_ROUTES, verifyEmailUrl } from '../auth-routes';

describe('verifyEmailUrl', () => {
  test('carries the email the person signed in with', () => {
    expect(verifyEmailUrl({ loginName: 'asha.rao@example.com' })).toBe(
      `${AUTH_ROUTES.verifyEmail}?email=asha.rao%40example.com`,
    );
  });

  test('asks for the email when the person signed in with a username', () => {
    expect(verifyEmailUrl({ loginName: 'asha.rao' })).toBe(AUTH_ROUTES.verifyEmail);
  });

  test('keeps the page to come back to after the sign-in that follows', () => {
    expect(
      verifyEmailUrl({ loginName: 'asha@example.com', callbackUrl: '/auction/a1?tab=steps' }),
    ).toBe(
      `${AUTH_ROUTES.verifyEmail}?email=asha%40example.com&callbackUrl=%2Fauction%2Fa1%3Ftab%3Dsteps`,
    );
  });

  test('drops a page to come back to that leaves this site', () => {
    expect(verifyEmailUrl({ loginName: 'asha.rao', callbackUrl: '//elsewhere.test' })).toBe(
      AUTH_ROUTES.verifyEmail,
    );
  });
});
