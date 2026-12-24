import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { afterSignInPath, isPathOfThisSite, signInUrl } from '../routes';

/** A user with the role `auctions.admin`, a self-registered participant, and the seed admin. */
const auctioneer = recordedAnswer('020-me-auctioneer.json').body as SessionInfo;
const participant = recordedAnswer('181-me-participant.json').body as SessionInfo;
const superadmin: SessionInfo = { ...auctioneer, permissions: ['platform.superadmin'] };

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
    expect(signInUrl('/\n/elsewhere.test')).toBe('/sign-in');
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

  // A browser drops tabs and line breaks from an address before it reads it, and reads `\` as
  // `/`: each of these is `//elsewhere.test` to it, another site.
  test.each([
    ['a tab', '/\t/elsewhere.test'],
    ['a line break', '/\n/elsewhere.test'],
    ['a carriage return', '/\r/elsewhere.test'],
    ['a tab before a backslash', '/\t\\elsewhere.test'],
  ])('an address that %s turns into another site is not', (_what, text) => {
    expect(new URL(text, 'https://this.test').host).toBe('elsewhere.test');
    expect(isPathOfThisSite(text)).toBe(false);
  });

  // No path of this app holds these, so they are refused without asking where they lead.
  test.each([
    ['a backslash further in', '/admin\\elsewhere.test'],
    ['a space before the path', ' /admin'],
    ['a null character', '/admin\u0000'],
  ])('an address with %s is not', (_what, text) => {
    expect(isPathOfThisSite(text)).toBe(false);
  });

  test('a path with a query that names another site stays a path of this one', () => {
    expect(isPathOfThisSite('/admin/users?next=https://elsewhere.test')).toBe(true);
  });
});

describe('afterSignInPath', () => {
  test('goes back to the page the person came from', () => {
    expect(afterSignInPath(auctioneer, '/auctions/a1?tab=steps')).toBe('/auctions/a1?tab=steps');
  });

  test('never leaves this site', () => {
    expect(afterSignInPath(participant, 'https://elsewhere.test')).toBe('/');
    expect(afterSignInPath(participant, '//elsewhere.test')).toBe('/');
    expect(afterSignInPath(participant, '/\t/elsewhere.test')).toBe('/');
  });

  test('is the person’s start page when they came from nowhere', () => {
    expect(afterSignInPath(participant, null)).toBe('/');
    expect(afterSignInPath(auctioneer, null)).toBe('/admin');
    expect(afterSignInPath(superadmin, null)).toBe('/admin');
  });

  test('is the password change first, whatever page was asked for', () => {
    const withMailedPassword = { ...superadmin, promptChangePassword: true };

    expect(afterSignInPath(withMailedPassword, '/admin/users')).toBe('/change-password');
  });

  test('does not send anyone to verify a mobile number', () => {
    const mobileNotVerified = { ...participant, mobileNoVerified: false };

    expect(afterSignInPath(mobileNotVerified, null)).toBe('/');
  });
});
