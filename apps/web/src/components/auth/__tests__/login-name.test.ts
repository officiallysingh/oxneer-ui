import { emailOfLoginName, kindOfLoginName } from '../login-name';

describe('kindOfLoginName', () => {
  test.each([
    ['asha.rao@example.com', 'email'],
    ['  asha.rao@example.com ', 'email'],
    ['9876543210', 'mobile'],
    ['asha.rao', 'username'],
    // Ten digits that no mobile number starts with are not one.
    ['1234567890', 'username'],
    ['', 'username'],
  ])('%j is a %s', (typed, kind) => {
    expect(kindOfLoginName(typed)).toBe(kind);
  });
});

describe('emailOfLoginName', () => {
  test('a login name that is an email is that email, trimmed', () => {
    expect(emailOfLoginName('  asha.rao@example.com ')).toBe('asha.rao@example.com');
  });

  test('a username or a mobile number names no email', () => {
    expect(emailOfLoginName('asha.rao')).toBeNull();
    expect(emailOfLoginName('9876543210')).toBeNull();
    expect(emailOfLoginName('')).toBeNull();
  });
});
