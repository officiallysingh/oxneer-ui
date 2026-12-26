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

const decline = jest.fn();
const declining = {
  decline,
  forget: jest.fn(),
  isDeclining: false,
  isDeclined: false,
  wasDeclinedBefore: false,
  refusal: null as string | null,
};
const useDeclineInvitation = jest.fn((auctionId: string, proof: unknown, place: string) => {
  void auctionId;
  void proof;
  void place;
  return declining;
});
jest.mock('../../auctions/_hooks/useDeclineInvitation', () => ({
  useDeclineInvitation: (auctionId: string, proof: unknown, place: string) =>
    useDeclineInvitation(auctionId, proof, place),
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
  decline.mockReset();
  useDeclineInvitation.mockClear();
  Object.assign(declining, {
    isDeclining: false,
    isDeclined: false,
    wasDeclinedBefore: false,
    refusal: null,
  });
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
    // The page has nothing above this: it is the page's heading.
    expect(
      screen.getByRole('heading', { level: 1, name: 'This link is for the auction’s staff' }),
    ).toBeInTheDocument();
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
  // The page has nothing above this: it is the page's heading.
  expect(
    screen.getByRole('heading', { level: 1, name: 'We couldn’t open your link' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refresh).toHaveBeenCalledTimes(1);
});

describe('declining an invitation', () => {
  const DECLINE_LINK = '/auctions/invitations/a1/indu@oxneer.test/482913/decline';

  test('needs no sign-in: the page asks for the reason where the link lands, and names the invited address', async () => {
    session.isSignedIn = false;

    await land(DECLINE_LINK);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Decline this invitation?' }),
    ).toBeInTheDocument();
    expect(slot('email-link-decline')).toHaveTextContent('indu@oxneer.test');
    expect(slot('email-link-decline')).toHaveTextContent(
      'This invitation to an auction on Oxneer was sent to indu@oxneer.test.',
    );
    expect(useDeclineInvitation).toHaveBeenCalledWith(
      'a1',
      { emailId: 'indu@oxneer.test', code: '482913' },
      'LINK',
    );
    expect(replace).not.toHaveBeenCalled();
  });

  test('the reason is sent as the decline, and no other way leads out of the page', async () => {
    await land(DECLINE_LINK);

    fireEvent.change(screen.getByLabelText(/Why you decline/), {
      target: { value: 'Not interested this time' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Decline invitation' }));

    expect(decline).toHaveBeenCalledWith('Not interested this time');
    expect(screen.queryByRole('button', { name: 'Keep the invitation' })).not.toBeInTheDocument();
  });

  test('a refusal is said on the page, which keeps the reason', async () => {
    const params = Promise.resolve({ slug: segmentsOf(DECLINE_LINK) });
    const page = () => (
      <Suspense fallback={null}>
        <EmailLinkPage params={params} />
      </Suspense>
    );
    let shown!: ReturnType<typeof render>;
    await act(async () => {
      shown = render(page());
    });
    fireEvent.change(screen.getByLabelText(/Why you decline/), {
      target: { value: 'Not interested this time' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Decline invitation' }));

    // The backend's answer to the click.
    declining.refusal =
      'This invitation can no longer be declined: it was accepted, or it has ended.';
    shown.rerender(page());

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This invitation can no longer be declined',
    );
    expect(screen.getByLabelText(/Why you decline/)).toHaveValue('Not interested this time');
    expect(slot('email-link-declined')).toBeNull();
  });

  test('once declined, the page says so and offers the auctions', async () => {
    declining.isDeclined = true;

    await land(DECLINE_LINK);

    // The form went with the button that had the keyboard: the page's heading takes it, and is
    // what a screen reader says next.
    const heading = screen.getByRole('heading', { level: 1, name: 'You declined the invitation' });
    expect(heading).toHaveFocus();
    expect(slot('email-link-declined')).toHaveTextContent('The auctioneer has been told.');
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toHaveAttribute('href', '/');
    expect(screen.queryByLabelText(/Why you decline/)).not.toBeInTheDocument();
  });

  test('an invitation declined before says that, and asks for no reason', async () => {
    declining.isDeclined = true;
    declining.wasDeclinedBefore = true;

    await land(DECLINE_LINK);

    expect(
      screen.getByRole('heading', { name: 'This invitation was declined already' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Why you decline/)).not.toBeInTheDocument();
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
    // The page has nothing above this: it is the page's heading.
    expect(
      screen.getByRole('heading', { level: 1, name: 'This link doesn’t work' }),
    ).toBeInTheDocument();
    expect(slot('email-link-damaged')).toHaveTextContent(
      'Open it again from the email, or copy its whole address.',
    );
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toHaveAttribute('href', '/');
    expect(replace).not.toHaveBeenCalled();
    expect(slot('email-link-opening')).not.toBeInTheDocument();
  });
});
