import type { Auction } from '@oxneer/api';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { PublicAuctionCard } from '../PublicAuctionCard';

const NOW = Date.parse('2026-12-20T10:00:00+05:30');
const HOUR = 60 * 60_000;
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

/** A published forward auction in rupees that starts in two days; `part` changes what a test is about. */
function auctionWith(part: Record<string, unknown> = {}): Auction {
  return {
    id: 'a1',
    title: 'Vintage watch',
    status: { type: { PUBLISHED: 'Published' } },
    direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
    accessibility: { PUBLIC: 'Public - Any registered user can view and participate' },
    settings: { currency: 'INR' },
    categories: [{ id: 'c1', name: 'Watches' }],
    subCategories: [{ id: 's1', name: 'Vintage' }],
    unit: {
      type: { SINGLE_UNIT: 'Single Item (Atomic)' },
      item: { id: 'listing-1', name: 'Watch', quantity: 1 },
      openingPrice: 10000,
    },
    schedule: { startTime: at(48), endTime: at(50) },
    closesAt: at(50),
    ...part,
  } as unknown as Auction;
}

const live = (part: Record<string, unknown> = {}) =>
  auctionWith({
    status: { type: { LIVE: 'Live' } },
    schedule: { startTime: at(-1), endTime: at(1) },
    closesAt: at(1),
    ...part,
  });

const badge = () => document.querySelector('[data-slot="auction-status-badge"]');
const ownState = () => document.querySelector('[data-slot="auction-card-own-state"]');

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('a card of the browse grid', () => {
  test('is one link to the auction’s page, with the title as a heading', () => {
    render(<PublicAuctionCard auction={auctionWith()} />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/auctions/a1');
    expect(screen.getByRole('heading', { name: 'Vintage watch' })).toBeInTheDocument();
  });

  test('a published auction is "Upcoming", a live one has the backend’s word', () => {
    const { unmount } = render(<PublicAuctionCard auction={auctionWith()} />);
    expect(badge()).toHaveAttribute('data-status', 'PUBLISHED');
    expect(badge()).toHaveTextContent('Upcoming');
    unmount();

    render(<PublicAuctionCard auction={live()} />);
    expect(badge()).toHaveAttribute('data-status', 'LIVE');
    expect(badge()).toHaveTextContent('Live');
  });

  test('the opening price is in the auction’s own currency, named by its direction', () => {
    const { unmount } = render(<PublicAuctionCard auction={auctionWith()} />);
    expect(screen.getByText('Opening bid')).toBeInTheDocument();
    expect(screen.getByText('₹10,000.00')).toBeInTheDocument();
    expect(screen.getByText('Selling · Watches · Vintage')).toBeInTheDocument();
    unmount();

    render(
      <PublicAuctionCard
        auction={auctionWith({
          direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
          settings: { currency: 'USD' },
        })}
      />,
    );
    expect(screen.getByText('Opening ask')).toBeInTheDocument();
    expect(screen.getByText('$10,000.00')).toBeInTheDocument();
    expect(screen.getByText('Buying · Watches · Vintage')).toBeInTheDocument();
  });

  test('a price the answer leaves out is a dash', () => {
    render(<PublicAuctionCard auction={auctionWith({ unit: null })} />);

    expect(screen.getByText('Opening bid').nextElementSibling).toHaveTextContent('—');
  });

  test('the picture is the listing’s, read at the address anyone may read', () => {
    const { container } = render(<PublicAuctionCard auction={auctionWith()} />);

    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'http://localhost:8090/api/v1/listings/listing-1/thumbnail/content',
    );
  });

  test('a listing without a picture, whose address answers 404, shows the placeholder', () => {
    const { container } = render(<PublicAuctionCard auction={auctionWith()} />);

    fireEvent.error(container.querySelector('img')!);

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-slot="auction-card-no-picture"]')).toBeInTheDocument();
  });

  test('only a private auction says so', () => {
    const { unmount } = render(<PublicAuctionCard auction={auctionWith()} />);
    expect(screen.queryByText('Private')).not.toBeInTheDocument();
    unmount();

    render(<PublicAuctionCard auction={auctionWith({ accessibility: { PRIVATE: 'Private' } })} />);
    expect(screen.getByText('Private')).toBeInTheDocument();
  });
});

describe('the time on a card', () => {
  test('a start days away is a date in the viewer’s zone, with the scheduled end below', () => {
    render(<PublicAuctionCard auction={auctionWith()} />);

    expect(screen.getByText('Starts').nextElementSibling).toHaveTextContent(/^22 Dec 2026, /);
    expect(screen.getByText(/^Ends/)).toHaveTextContent(/Ends 22 Dec 2026, /);
  });

  test('a start within a day is counted down', () => {
    render(
      <PublicAuctionCard
        auction={auctionWith({ schedule: { startTime: at(3), endTime: at(5) } })}
      />,
    );

    expect(screen.getByText('Starts in').nextElementSibling).toHaveTextContent('3h 0m');
  });

  test('a live auction counts down to its close and follows a close that an offer moved', () => {
    const { rerender } = render(<PublicAuctionCard auction={live()} />);
    expect(screen.getByText('Closes in').nextElementSibling).toHaveTextContent('1h 0m');
    expect(screen.queryByText(/^Ends/)).not.toBeInTheDocument();

    act(() => jest.advanceTimersByTime(55 * 60_000));
    expect(screen.getByRole('timer')).toHaveTextContent('5m 00s');

    rerender(<PublicAuctionCard auction={live({ closesAt: at(1 + 2 / 60) })} />);
    expect(screen.getByRole('timer')).toHaveTextContent('7m 00s');
  });

  test('past the close and still live, it is closing: the status follows at the next read', () => {
    render(<PublicAuctionCard auction={live({ closesAt: at(-0.001) })} />);

    expect(screen.getByRole('timer')).toHaveTextContent('Closing…');
  });

  test('past the start and still published, it is starting', () => {
    render(
      <PublicAuctionCard
        auction={auctionWith({ schedule: { startTime: at(-0.001), endTime: at(2) } })}
      />,
    );

    expect(screen.getByRole('timer')).toHaveTextContent('Starting…');
  });
});

describe('the viewer’s own state on a card', () => {
  const invited = (statusName: string, rest: Record<string, unknown> = {}) => ({
    myInvitation: { status: { [statusName]: statusName }, ...rest },
  });

  test('a visitor has none', () => {
    render(<PublicAuctionCard auction={auctionWith()} />);

    expect(ownState()).toBeNull();
  });

  test('invited: accept by the time the invitation expires', () => {
    render(<PublicAuctionCard auction={auctionWith(invited('INVITED', { expiresAt: at(24) }))} />);

    expect(ownState()).toHaveAttribute('data-state', 'INVITED');
    expect(ownState()).toHaveTextContent(/^Invited: accept by 21 Dec 2026, /);
  });

  test('told about a public auction: join before its entry closes', () => {
    render(
      <PublicAuctionCard
        auction={auctionWith({ ...invited('ANNOUNCED'), entryClosesAt: at(48) })}
      />,
    );

    expect(ownState()).toHaveTextContent(/^Told about it: join before 22 Dec 2026, /);
  });

  test('who takes part reads "Joined" in a public auction and "Accepted" in a private one', () => {
    const { unmount } = render(<PublicAuctionCard auction={auctionWith(invited('NA'))} />);
    expect(ownState()).toHaveTextContent(/^Joined$/);
    unmount();

    render(<PublicAuctionCard auction={auctionWith(invited('ACCEPTED'))} />);
    expect(ownState()).toHaveTextContent(/^Accepted$/);
  });
});
