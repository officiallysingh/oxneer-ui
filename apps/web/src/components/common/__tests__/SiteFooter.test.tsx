import { render, screen } from '@testing-library/react';

import SiteFooter from '../SiteFooter';

const session = { isLoading: false, isSignedIn: false };
jest.mock('@/hooks/useSession', () => ({ useSession: () => session }));

const linkNames = () => screen.getAllByRole('link').map((link) => link.textContent);

describe('the account links of the footer', () => {
  test('offer a visitor the sign-in and an account', () => {
    Object.assign(session, { isLoading: false, isSignedIn: false });
    render(<SiteFooter />);

    expect(linkNames()).toEqual(expect.arrayContaining(['Sign in', 'Create account']));
    expect(linkNames()).not.toContain('Profile');
  });

  test('offer someone signed in their profile, and no sign-in', () => {
    Object.assign(session, { isLoading: false, isSignedIn: true });
    render(<SiteFooter />);

    expect(linkNames()).toContain('Profile');
    expect(linkNames()).not.toContain('Sign in');
    expect(linkNames()).not.toContain('Create account');
  });

  test('offer neither while it is not known who is there', () => {
    Object.assign(session, { isLoading: true, isSignedIn: false });
    render(<SiteFooter />);

    expect(linkNames()).not.toContain('Sign in');
    expect(linkNames()).not.toContain('Profile');
  });
});
