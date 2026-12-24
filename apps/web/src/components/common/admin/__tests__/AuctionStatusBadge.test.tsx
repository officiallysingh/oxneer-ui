import { render, screen } from '@testing-library/react';
import type { Auction } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { AUCTION_STATUSES, statusNameOf } from '@/lib/auction/status';

import { AuctionStatusBadge, StatusBadge } from '../AuctionStatusBadge';

/** One recorded auction per status, as the auctioneer reads it. */
const RECORDED_IN = {
  DRAFT: '151-auctions-list-all.json',
  SCHEDULED: '031-auction-scheduled-expanded.json',
  PUBLISHED: '063-auction-PUBLISHED.json',
  LIVE: '066-auction-LIVE.json',
  CLOSED: '132-final-CLOSED.json',
  AWARDED: '093-final-AWARDED.json',
  SETTLED: '159-final-SETTLED.json',
  CANCELLED: '151-auctions-list-all.json',
  FAILED: '079-auction-FAILED.json',
  UNFULFILLED: '137-final-UNFULFILLED.json',
} as const;

type StatusName = keyof typeof RECORDED_IN;

function recordedAuction(name: StatusName): Auction {
  const body = recordedAnswer(RECORDED_IN[name]).body as Auction | { content: Auction[] };
  const auctions = 'content' in body ? body.content : [body];
  const found = auctions.find((auction) => statusNameOf(auction.status) === name);
  if (!found) throw new Error(`${RECORDED_IN[name]} holds no ${name} auction`);
  return found;
}

/** The pill is the element that carries the tone's classes. */
function pillOf(label: string): HTMLElement {
  const pill = screen.getByText(label).closest('[data-slot="auction-status-badge"]')?.parentElement;
  if (!pill) throw new Error(`No badge reads “${label}”`);
  return pill;
}

describe('AuctionStatusBadge', () => {
  test.each([
    ['DRAFT', 'Draft', 'text-muted-foreground'],
    ['SCHEDULED', 'Scheduled', 'text-info'],
    ['PUBLISHED', 'Published', 'text-info'],
    ['LIVE', 'Live', 'text-success'],
    ['CLOSED', 'Closed', 'text-warning'],
    ['AWARDED', 'Awarded', 'text-success'],
    ['SETTLED', 'Settled', 'text-success'],
    ['CANCELLED', 'Cancelled', 'text-destructive'],
    ['FAILED', 'Failed', 'text-foreground'],
    ['UNFULFILLED', 'Unfulfilled', 'text-destructive'],
  ] as const)('a recorded %s auction reads “%s” in its own tone', (name, label, toneClass) => {
    render(<AuctionStatusBadge status={recordedAuction(name).status} />);

    expect(pillOf(label)).toHaveClass(toneClass);
    expect(screen.getByText(label).closest('[data-status]')).toHaveAttribute('data-status', name);
  });

  test('the ten recorded auctions on one page show ten different badges', () => {
    render(
      <ul>
        {AUCTION_STATUSES.map((name) => (
          <li key={name}>
            <AuctionStatusBadge status={recordedAuction(name).status} size="sm" />
          </li>
        ))}
      </ul>,
    );

    const shown = [...document.querySelectorAll('[data-status]')].map((badge) => ({
      status: badge.getAttribute('data-status'),
      icon: badge
        .querySelector('svg')
        ?.getAttribute('class')
        ?.match(/lucide-[a-z-]+/)?.[0],
    }));

    expect(shown.map((badge) => badge.status)).toEqual([...AUCTION_STATUSES]);
    // Statuses share tones, so the icon is what tells each from the others.
    expect(new Set(shown.map((badge) => badge.icon)).size).toBe(10);
  });

  test('only a live auction draws the eye with a moving icon', () => {
    render(
      <>
        <AuctionStatusBadge status={recordedAuction('LIVE').status} />
        <AuctionStatusBadge status={recordedAuction('PUBLISHED').status} />
      </>,
    );

    expect(pillOf('Live').querySelector('svg')).toHaveClass('motion-safe:animate-pulse');
    expect(pillOf('Published').querySelector('svg')).not.toHaveClass('motion-safe:animate-pulse');
  });

  test('shows the backend’s own word for the status', () => {
    const status = { ...recordedAuction('LIVE').status, type: { LIVE: 'Bidding open' } };

    render(<AuctionStatusBadge status={status} />);

    expect(screen.getByText('Bidding open')).toBeInTheDocument();
  });

  test('can be shown without its icon', () => {
    render(<AuctionStatusBadge status={recordedAuction('LIVE').status} showIcon={false} />);

    expect(pillOf('Live').querySelector('svg')).toBeNull();
  });

  test('the icon is decoration: the word alone is read out', () => {
    render(<AuctionStatusBadge status={recordedAuction('CLOSED').status} />);

    expect(pillOf('Closed').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('StatusBadge, for the screens on the legacy client', () => {
  test('reads the status from the object the backend sends', () => {
    render(<StatusBadge value={{ UNFULFILLED: 'Unfulfilled' }} />);

    expect(pillOf('Unfulfilled')).toHaveClass('text-destructive');
  });

  test('a status that no longer exists gets no meaning of its own', () => {
    render(<StatusBadge value="COMPLETED" />);

    expect(pillOf('Completed')).toHaveClass('text-muted-foreground');
  });

  test('nothing to show is a dash', () => {
    render(<StatusBadge value={undefined} />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
