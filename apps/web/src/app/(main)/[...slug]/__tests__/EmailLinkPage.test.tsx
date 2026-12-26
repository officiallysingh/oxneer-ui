/** Where a link of an email lands. The session and the router are mocked; the journeys follow real mails. */
import { Suspense } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

import EmailLinkPage from '../page';

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const refresh = jest.fn();
const session = {
  isSignedIn: true,
  isLoading: false,
  isError: false,
  /** Whether the person holds a permission of the administration. */
  isStaff: true,
};
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({
    ...session,
    refresh,
    viewer: {
      username: session.isSignedIn ? 'bela' : null,
      can: () => session.isStaff,
      canAny: () => session.isStaff,
      canGiveAccess: false,
    },
  }),
}));

const declineCard = jest.fn();
jest.mock('@/components/common/auction/InvitationActionCard', () => ({
  InvitationActionCard: (props: unknown) => {
    declineCard(props);
    return <p>The decline card</p>;
  },
}));

const segmentsOf = (path: string) => Buffer.from(path, 'utf8').toString('base64').split('/');

async function land(path: string | string[]) {
  const slug = typeof path === 'string' ? segmentsOf(path) : path;
  let shown!: ReturnType<typeof render>;
  await act(async () => {
    shown = render(
      <Suspense fallback={null}>
        <EmailLinkPage params={Promise.resolve({ slug })} />
      </Suspense>,
    );
  });
  return shown;
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

beforeEach(() => {
  replace.mockReset();
  declineCard.mockReset();
  refresh.mockReset();
  session.isSignedIn = true;
  session.isLoading = false;
  session.isError = false;
  session.isStaff = true;
});

describe('a link to a page, for someone who is signed in', () => {
  test.each([
    ['the auction’s page', '/auctions/a1', '/auctions/a1'],
    [
      'the invitation, with its code for the auction’s page',
      '/auctions/invitations/a1/482913/accept',
      '/auctions/a1?invitation=482913',
    ],
    ['the administration view', '/admin/auctions/a1/view', '/admin/auctions/a1/view'],
    [
      'the administration view on a participant’s step',
      '/admin/auctions/a1/view?participant=p1&step=s1',
      '/admin/auctions/a1/view?participant=p1&step=s1',
    ],
  ])('%s', async (_what, path, page) => {
    await land(path);

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(page);
    expect(screen.getByRole('status')).toHaveTextContent('Opening your link…');
  });
});

describe('a link to a page, for someone who is not signed in', () => {
  beforeEach(() => {
    session.isSignedIn = false;
  });

  test('they sign in first, and are taken on to the auction afterwards', async () => {
    await land('/auctions/a1');

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fauctions%2Fa1');
  });

  test('the code of an invitation comes along through the sign-in', async () => {
    await land('/auctions/invitations/a1/482913/accept');

    expect(replace).toHaveBeenCalledWith(
      `/sign-in?callbackUrl=${encodeURIComponent('/auctions/a1?invitation=482913')}`,
    );
  });

  test('and so do the participant and the step of an administration link', async () => {
    await land('/admin/auctions/a1/view?participant=p1&step=s1');

    expect(replace).toHaveBeenCalledWith(
      `/sign-in?callbackUrl=${encodeURIComponent('/admin/auctions/a1/view?participant=p1&step=s1')}`,
    );
  });
});

test('until it is known who reads, the page goes nowhere; then it goes on', async () => {
  session.isLoading = true;
  session.isSignedIn = false;

  const shown = await land('/auctions/a1');

  expect(replace).not.toHaveBeenCalled();
  expect(slot('email-link-opening')).toBeInTheDocument();

  session.isLoading = false;
  session.isSignedIn = true;
  await act(async () => {
    shown.rerender(
      <Suspense fallback={null}>
        <EmailLinkPage params={Promise.resolve({ slug: segmentsOf('/auctions/a1') })} />
      </Suspense>,
    );
  });

  expect(replace).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith('/auctions/a1');
});

describe('a link for an auction’s staff, followed by someone who is none', () => {
  beforeEach(() => {
    session.isStaff = false;
  });

  test('they are told so, by the name they are signed in with, and taken nowhere', async () => {
    await land('/admin/auctions/a1/view?participant=p1&step=s1');

    expect(slot('email-link-no-access')).toHaveTextContent('This link is for the auction’s staff');
    expect(slot('email-link-no-access')).toHaveTextContent(
      'You are signed in as bela, who has no access to the administration. Sign in with the account the email was sent to.',
    );
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toHaveAttribute('href', '/');
    expect(replace).not.toHaveBeenCalled();
    expect(slot('email-link-opening')).not.toBeInTheDocument();
  });

  test('a link to an auction’s own page is theirs to follow', async () => {
    await land('/auctions/a1');

    expect(replace).toHaveBeenCalledWith('/auctions/a1');
    expect(slot('email-link-no-access')).not.toBeInTheDocument();
  });

  test('not signed in, they sign in first: who they are decides afterwards', async () => {
    session.isSignedIn = false;

    await land('/admin/auctions/a1/view');

    expect(replace).toHaveBeenCalledWith('/sign-in?callbackUrl=%2Fadmin%2Fauctions%2Fa1%2Fview');
    expect(slot('email-link-no-access')).not.toBeInTheDocument();
  });
});

test('a session that could not be read sends nobody to the sign-in: it is said, and read again', async () => {
  session.isError = true;
  session.isSignedIn = false;

  await land('/auctions/a1');

  expect(replace).not.toHaveBeenCalled();
  expect(slot('email-link-problem')).toHaveTextContent('We couldn’t open your link');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refresh).toHaveBeenCalledTimes(1);
});

describe('declining an invitation', () => {
  test('needs no sign-in: the card is shown where the link lands, with the address and the code', async () => {
    session.isSignedIn = false;

    await land('/auctions/invitations/a1/indu@oxneer.test/482913/decline');

    expect(screen.getByText('The decline card')).toBeInTheDocument();
    expect(declineCard).toHaveBeenCalledWith({
      auctionId: 'a1',
      auction: null,
      link: { action: 'decline', emailId: 'indu@oxneer.test', code: '482913' },
    });
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('a link that is damaged', () => {
  test.each([
    ['a word that is no link of an email', ['pricing']],
    ['a link to somewhere the backend never sends', segmentsOf('/admin/users')],
    ['a link to another site', segmentsOf('//evil.example/auctions/a1')],
  ])('%s says so, and leads nowhere by itself', async (_what, slug) => {
    session.isSignedIn = false;

    await land(slug);

    expect(slot('email-link-damaged')).toHaveTextContent('This link doesn’t work');
    expect(slot('email-link-damaged')).toHaveTextContent(
      'Open it again from the email, or copy its whole address.',
    );
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toHaveAttribute('href', '/');
    expect(replace).not.toHaveBeenCalled();
    expect(slot('email-link-opening')).not.toBeInTheDocument();
  });
});
