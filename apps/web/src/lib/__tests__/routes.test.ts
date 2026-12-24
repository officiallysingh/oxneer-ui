import { isPathOfThisSite, signInUrl } from '../routes';

describe('signInUrl', () => {
  test('carries the page to come back to', () => {
    expect(signInUrl('/admin/users?enabled=true')).toBe(
      '/sign-in?callbackUrl=%2Fadmin%2Fusers%3Fenabled%3Dtrue',
    );
  });

  test('is the plain page when there is nowhere to come back to', () => {
    expect(signInUrl()).toBe('/sign-in');
    expect(signInUrl('')).toBe('/sign-in');
  });

  test('never comes back to the sign-in page itself', () => {
    expect(signInUrl('/sign-in?callbackUrl=%2Fadmin')).toBe('/sign-in');
  });

  test('drops an address that is not a path of this site', () => {
    expect(signInUrl('https://elsewhere.test/admin')).toBe('/sign-in');
    expect(signInUrl('//elsewhere.test')).toBe('/sign-in');
  });
});

describe('isPathOfThisSite', () => {
  test.each(['/', '/admin', '/admin/users?page=2#top'])('%s is one', (path) => {
    expect(isPathOfThisSite(path)).toBe(true);
  });

  test.each([
    'https://elsewhere.test',
    '//elsewhere.test',
    '/\\elsewhere.test',
    'admin',
    'javascript:alert(1)',
    '',
  ])('%s is not', (text) => {
    expect(isPathOfThisSite(text)).toBe(false);
  });
});
