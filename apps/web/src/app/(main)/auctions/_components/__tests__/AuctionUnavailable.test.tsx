import { ApiProblem } from '@oxneer/api';
import { fireEvent, render, screen } from '@testing-library/react';

import { AuctionGone, AuctionProblem } from '../AuctionUnavailable';

/** Nothing but that the auction is not shown: no record says why, and no link was followed. */
const UNEXPLAINED = { auctionId: 'a1', ending: null, linkCode: null };

describe('an auction the backend does not show', () => {
  test('a visitor reads that it has ended or is private, and is offered to sign in and come back', () => {
    render(<AuctionGone {...UNEXPLAINED} wasShown={false} isSignedIn={false} />);

    expect(screen.getByRole('heading', { name: 'This auction is not open' })).toBeInTheDocument();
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
    expect(screen.getByText('The registration could not be verified')).toBeInTheDocument();
    expect(screen.queryByText(/invite you again/)).not.toBeInTheDocument();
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
  test('someone signed in reads that the invitation is not for this account', () => {
    render(<AuctionGone {...UNEXPLAINED} linkCode="482913" wasShown={false} isSignedIn />);

    expect(
      screen.getByRole('heading', { name: 'This invitation is not for this account' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'It was sent to another email address, or it was withdrawn. Sign in with the account whose email received it.',
      ),
    ).toBeInTheDocument();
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
