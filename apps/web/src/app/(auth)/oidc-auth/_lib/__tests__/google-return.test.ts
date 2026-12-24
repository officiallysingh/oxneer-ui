import { googleReturnOf } from '../google-return';

const returned = (query: string) => googleReturnOf(new URLSearchParams(query));

describe('googleReturnOf', () => {
  test('the Google email has an account: signed in', () => {
    const query =
      'authenticationMode=OIDC_LOGIN&authenticated=true&username=asha.rao&promptChangePassword=false';
    expect(returned(query)).toEqual({ kind: 'signed-in' });
  });

  test('no account has that email: a new person, read before "authenticated", which is false for them', () => {
    const query =
      'authenticationMode=OIDC_LOGIN&authenticated=false&newUser=true&emailId=asha.rao%40example.com' +
      '&firstName=Asha&lastName=Rao&picture=https%3A%2F%2Flh3.googleusercontent.com%2Fa%2Fpicture&registrationTicket=a-ticket';

    expect(returned(query)).toEqual({
      kind: 'new-person',
      proof: { email: 'asha.rao@example.com', registrationTicket: 'a-ticket' },
      firstName: 'Asha',
      lastName: 'Rao',
      pictureUrl: 'https://lh3.googleusercontent.com/a/picture',
    });
  });

  test('what Google does not give comes empty, and is taken as nothing', () => {
    const query =
      'authenticated=false&newUser=true&emailId=asha.rao%40example.com&firstName=&lastName=&picture=&registrationTicket=a-ticket';

    expect(returned(query)).toMatchObject({ firstName: '', lastName: '', pictureUrl: null });
  });

  test.each([
    ['without the ticket', 'authenticated=false&newUser=true&emailId=asha.rao%40example.com'],
    ['without the email', 'authenticated=false&newUser=true&registrationTicket=a-ticket'],
  ])('a new person %s cannot register: the sign-in did not complete', (_case, query) => {
    expect(returned(query)).toEqual({
      kind: 'refused',
      sentence: 'Sign-in with Google did not complete. Try again.',
    });
  });

  test('the account’s email is not verified on the platform: on to the verification', () => {
    expect(returned('authenticated=false&error=account-email-not-verified')).toEqual({
      kind: 'email-to-verify',
    });
  });

  test.each([
    [
      'email-not-verified',
      'Google has not verified this email address. Use another way to sign in.',
    ],
    ['account-not-active', 'This account is not active. Contact your administrator.'],
    ['authentication-failed', 'Sign-in with Google did not complete. Try again.'],
    ['something-new', 'Sign-in with Google did not complete. Try again.'],
  ])('error=%s', (error, sentence) => {
    expect(returned(`authenticated=false&error=${error}`)).toEqual({ kind: 'refused', sentence });
  });

  test('an address without any of it (opened by hand) did not complete either', () => {
    expect(returned('')).toMatchObject({ kind: 'refused' });
  });
});
