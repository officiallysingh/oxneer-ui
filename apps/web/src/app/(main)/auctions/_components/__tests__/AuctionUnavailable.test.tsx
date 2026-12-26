import { ApiProblem } from '@oxneer/api';
import { fireEvent, render, screen } from '@testing-library/react';

import { AuctionGone, AuctionProblem } from '../AuctionUnavailable';

describe('an auction the backend does not show', () => {
  test('a visitor reads that it has ended or is private, and is offered to sign in and come back', () => {
    render(<AuctionGone auctionId="a1" wasShown={false} isSignedIn={false} />);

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
    render(<AuctionGone auctionId="a1" wasShown={false} isSignedIn />);

    expect(
      screen.getByText(
        'It has ended, or it is private. Its result is shown to the people who took part in it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  test('a page that showed the auction until now knows that it has ended', () => {
    render(<AuctionGone auctionId="a1" wasShown isSignedIn={false} />);

    expect(screen.getByRole('heading', { name: 'This auction has ended' })).toBeInTheDocument();
    expect(
      screen.getByText('If you took part in it or were invited to it, sign in to see it.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/it is private/)).not.toBeInTheDocument();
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
