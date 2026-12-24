import type { Auction, AuctionStatusName } from '@oxneer/api';
import { render, screen } from '@testing-library/react';

import { AuctionPriceCell, AuctionProtocolTags, AuctionScheduleCell } from '../AuctionListCells';

const START = '2026-12-20T06:00:00Z';
const SCHEDULED_END = '2026-12-20T07:00:00Z';
/** A soft close moved the close five minutes behind the scheduled end. */
const CLOSES_AT = '2026-12-20T07:05:00Z';

function auction(status: AuctionStatusName, details: Partial<Auction> = {}): Auction {
  return {
    id: 'a',
    status: { type: { [status]: status } },
    schedule: { startTime: START, endTime: SCHEDULED_END },
    closesAt: CLOSES_AT,
    settings: { currency: 'INR' },
    ...details,
  } as unknown as Auction;
}

describe('AuctionScheduleCell', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-20T06:55:00Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('counts a live auction down to its close, which a soft close moved, not to the scheduled end', () => {
    render(<AuctionScheduleCell auction={auction('LIVE')} />);

    expect(screen.getByRole('timer')).toHaveTextContent('10m 00s');
    expect(screen.getByText(/^Ends in/)).toBeInTheDocument();
  });

  it.each(['PUBLISHED', 'CLOSED', 'FAILED'] as const)(
    'shows the time of the start, and no countdown, for an auction that is %s',
    (status) => {
      render(<AuctionScheduleCell auction={auction(status)} />);

      expect(screen.queryByRole('timer')).not.toBeInTheDocument();
      expect(screen.getByText(/20 Dec 2026/)).toBeInTheDocument();
    },
  );

  it('says that an auction without a start is not scheduled', () => {
    render(<AuctionScheduleCell auction={auction('DRAFT', { schedule: null })} />);

    expect(screen.getByText('Not scheduled')).toBeInTheDocument();
  });
});

describe('AuctionPriceCell', () => {
  it('shows the opening price of the unit in the auction’s currency', () => {
    const priced = auction('DRAFT', {
      unit: { openingPrice: 2500 } as Auction['unit'],
      settings: { currency: 'USD' } as Auction['settings'],
    });
    render(<AuctionPriceCell auction={priced} />);

    expect(screen.getByText('$2,500.00')).toBeInTheDocument();
  });

  it('shows a dash for an auction that has no unit yet', () => {
    render(<AuctionPriceCell auction={auction('DRAFT', { unit: null })} />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

describe('AuctionProtocolTags', () => {
  it('shows one word for the access and the direction, with the backend’s sentence as tooltip', () => {
    const tagged = auction('DRAFT', {
      accessibility: {
        PRIVATE: 'Private - Only registered users the auctioneer invites can view and participate',
      },
      direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
    } as Partial<Auction>);
    render(<AuctionProtocolTags auction={tagged} />);

    expect(screen.getByText('Private')).toHaveAttribute(
      'title',
      'Private - Only registered users the auctioneer invites can view and participate',
    );
    expect(screen.getByText('Reverse')).toHaveAttribute(
      'title',
      'Reverse/Descending Price - Buy side',
    );
  });
});
