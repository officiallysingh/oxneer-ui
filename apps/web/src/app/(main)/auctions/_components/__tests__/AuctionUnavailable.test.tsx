import { ApiProblem } from '@oxneer/api';
import { fireEvent, render, screen } from '@testing-library/react';

import { AuctionGone, AuctionProblem } from '../AuctionUnavailable';

const signOut = jest.fn();
const signOutThenShow = jest.fn();
jest.mock('@/hooks/useSession', () => ({
  useSignOut: (then: string) => {
    signOutThenShow(then);
    return { signOut, isSigningOut: false, hasSignedOut: false };
  },
}));

beforeEach(() => {
  signOut.mockReset();
  signOutThenShow.mockReset();
});

/** Nothing but that the auction is not shown: no record says why, and no link was followed. */
const UNEXPLAINED = { auctionId: 'a1', ending: null, linkCode: null, hasNoRecord: false };

describe('an auction the backend does not show', () => {
  test('a visitor reads that it has ended or is private, and is offered to sign in and come back', () => {
    render(<AuctionGone {...UNEXPLAINED} wasShown={false} isSignedIn={false} />);

    // The page has nothing above this: it is the page's heading.
    expect(
      screen.getByRole('heading', { level: 1, name: 'This auction is not open' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'It has ended, or it is private. If you took part in it or were invited to it, sign in to see it.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in?callbackUrl=%2Fauctions%2Fa1',
    );
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toHaveAttribute(
      'href',
      '/#auctions',
    );
  });

  test('someone signed in is not offered to sign in', () => {
    render(<AuctionGone {...UNEXPLAINED} wasShown={false} isSignedIn />);

    expect(
      screen.getByText(
        'It has ended, or it is private. Its result is shown to the people who took part in it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  test('a page that showed the auction until now knows that it has ended', () => {
    render(<AuctionGone {...UNEXPLAINED} wasShown isSignedIn={false} />);

    expect(screen.getByRole('heading', { name: 'This auction has ended' })).toBeInTheDocument();
    expect(
      screen.getByText('If you took part in it or were invited to it, sign in to see it.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/it is private/)).not.toBeInTheDocument();
  });
});

describe('a private auction of someone whose invitation is over', () => {
  const gone = (ending: {
    why: 'REVOKED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED';
    reason: string | null;
  }) => render(<AuctionGone {...UNEXPLAINED} ending={ending} wasShown={false} isSignedIn />);

  test.each([
    [
      'DECLINED',
      'You declined the invitation to this auction',
      'To take part after all, ask the auctioneer to invite you again.',
    ],
    [
      'CANCELLED',
      'Your invitation to this auction was cancelled',
      'To take part after all, ask the auctioneer to invite you again.',
    ],
    [
      'EXPIRED',
      'Your invitation to this auction has expired',
      'Invitations to this auction are no longer sent.',
    ],
  ] as const)('says that the invitation is %s, and what can be done', (why, title, whatNow) => {
    gone({ why, reason: null });

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(whatNow)).toBeInTheDocument();
    expect(screen.queryByText(/It has ended, or it is private/)).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="auction-gone"]')).toHaveAttribute(
      'data-ending',
      why,
    );
  });

  test('a revoke is told with the auctioneer’s reason, and nothing is offered about it', () => {
    gone({ why: 'REVOKED', reason: 'The registration could not be verified' });

    expect(
      screen.getByRole('heading', { name: 'Your participation in this auction was revoked' }),
    ).toBeInTheDocument();
    // The words are the auctioneer's, and are said as theirs.
    expect(
      screen.getByText('The auctioneer’s reason: The registration could not be verified'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/invite you again/)).not.toBeInTheDocument();
  });

  test('a revoke without a reason still says who took the person out', () => {
    gone({ why: 'REVOKED', reason: null });

    expect(screen.getByText('The auctioneer took you out of this auction.')).toBeInTheDocument();
    expect(screen.queryByText(/The auctioneer’s reason/)).not.toBeInTheDocument();
  });

  test('a long reason without a space does not widen the page', () => {
    gone({ why: 'REVOKED', reason: 'x'.repeat(200) });

    expect(screen.getByText(/The auctioneer’s reason/)).toHaveClass('break-words');
  });

  test('the page that showed the auction until now says why it went, not that it ended', () => {
    render(
      <AuctionGone
        {...UNEXPLAINED}
        ending={{ why: 'CANCELLED', reason: null }}
        wasShown
        isSignedIn
      />,
    );

    expect(
      screen.queryByRole('heading', { name: 'This auction has ended' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Your invitation to this auction was cancelled' }),
    ).toBeInTheDocument();
  });
});

describe('the accept link of an invitation, followed to an auction that is not shown', () => {
  const anothers = () =>
    render(
      <AuctionGone {...UNEXPLAINED} linkCode="482913" hasNoRecord wasShown={false} isSignedIn />,
    );

  test('someone signed in who has no record here reads that the invitation is not for this account', () => {
    anothers();

    expect(
      screen.getByRole('heading', { name: 'This invitation is not for this account' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'It was sent to another email address, or it was withdrawn. Sign in with the account whose email received it.',
      ),
    ).toBeInTheDocument();
  });

  test('and is offered to do that: signing out leads to the sign-in, which comes back with the link’s code', () => {
    anothers();

    fireEvent.click(screen.getByRole('button', { name: 'Sign in with another account' }));

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOutThenShow).toHaveBeenLastCalledWith(
      '/sign-in?callbackUrl=%2Fauctions%2Fa1%3Finvitation%3D482913',
    );
  });

  test('someone whose record could not be read is not told that the invitation is another’s', () => {
    render(<AuctionGone {...UNEXPLAINED} linkCode="482913" wasShown={false} isSignedIn />);

    expect(screen.getByRole('heading', { name: 'This auction is not open' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign in with another account' }),
    ).not.toBeInTheDocument();
  });

  test('without a link nobody is offered another account', () => {
    render(<AuctionGone {...UNEXPLAINED} hasNoRecord wasShown={false} isSignedIn />);

    expect(screen.getByRole('heading', { name: 'This auction is not open' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign in with another account' }),
    ).not.toBeInTheDocument();
  });

  test('a visitor signs in and comes back with the code of the link', () => {
    render(<AuctionGone {...UNEXPLAINED} linkCode="482913" wasShown={false} isSignedIn={false} />);

    expect(screen.getByRole('heading', { name: 'This auction is not open' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in?callbackUrl=%2Fauctions%2Fa1%3Finvitation%3D482913',
    );
  });

  test('what the person’s record says of their invitation comes before the link', () => {
    render(
      <AuctionGone
        {...UNEXPLAINED}
        linkCode="482913"
        ending={{ why: 'EXPIRED', reason: null }}
        wasShown={false}
        isSignedIn
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Your invitation to this auction has expired' }),
    ).toBeInTheDocument();
  });
});

describe('an auction that could not be read', () => {
  test('says that the server could not be reached, and reads again', () => {
    const onRetry = jest.fn();
    const unreachable = new ApiProblem({
      status: 0,
      code: 'network-error',
      title: 'No connection',
      detail: 'The server could not be reached',
    });

    render(<AuctionProblem problem={unreachable} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toHaveTextContent('The server could not be reached');
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Browse auctions' })).toBeInTheDocument();
  });
});
