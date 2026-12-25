import type { Auction } from '@oxneer/api';
import { render, screen } from '@testing-library/react';

import { attentionByAuction } from '../../../_lib/auction-display';
import {
  AuctionIdentity,
  AuctionPriceCell,
  AuctionScheduleCell,
  AuctionStatusCell,
} from '../AuctionListCells';

/** An auction with only what a cell reads of it. */
function auctionWith(
  part: Record<string, unknown> & { statusName?: string; changedAt?: string },
): Auction {
  const { statusName = 'AWARDED', changedAt = '2026-11-14T12:00:00+05:30', ...rest } = part;
  return {
    id: 'a1',
    title: 'Vintage watch',
    status: { type: { [statusName]: statusName }, changedAt },
    ...rest,
  } as unknown as Auction;
}

const NOTHING_WAITS = attentionByAuction([]);

describe('the status of a row', () => {
  test('says since when, with the whole time for whoever asks', () => {
    render(<AuctionStatusCell auction={auctionWith({})} attention={NOTHING_WAITS} />);

    const since = screen.getByText(/^since /);
    expect(since).toHaveTextContent('since 14 Nov 2026');
    expect(since).toHaveAttribute('title', expect.stringMatching(/^Since 14 Nov 2026, /));
    expect(screen.queryByText('Waits for your decision')).not.toBeInTheDocument();
  });

  test('a closed auction is marked: it waits for the decision on its award', () => {
    render(
      <AuctionStatusCell
        auction={auctionWith({ statusName: 'CLOSED' })}
        attention={NOTHING_WAITS}
      />,
    );

    expect(screen.getByText('Waits for your decision')).toBeInTheDocument();
  });

  test('an auction the platform lists is marked with the platform’s reason', () => {
    const attention = attentionByAuction([
      { auctionId: 'a1', reason: { SETTLEMENT_OVERDUE: 'Settlement overdue' } },
    ]);

    render(<AuctionStatusCell auction={auctionWith({})} attention={attention} />);

    expect(screen.getByText('Settlement overdue')).toBeInTheDocument();
  });
});

describe('the auctioneers of a row', () => {
  test('the first by name, the others counted, all of them for a screen reader and in the tooltip', () => {
    const auction = auctionWith({
      auctioneers: [
        { username: 'kiran.shah', firstName: 'Kiran', lastName: 'Shah' },
        { username: 'meera.nair', firstName: 'Meera', lastName: 'Nair' },
        { username: 'desk.two' },
      ],
    });

    render(<AuctionIdentity auction={auction} />);

    expect(screen.getByText('Kiran Shah')).toBeInTheDocument();
    expect(screen.getByText('+2')).toHaveTextContent('+2: Meera Nair, desk.two');
    expect(screen.getByTitle('Auctioneers: Kiran Shah, Meera Nair, desk.two')).toBeInTheDocument();
  });

  test('one is named as the auctioneer', () => {
    const auction = auctionWith({
      auctioneers: [{ username: 'kiran.shah', firstName: 'Kiran', lastName: 'Shah' }],
    });

    render(<AuctionIdentity auction={auction} />);

    expect(screen.getByTitle('Auctioneer: Kiran Shah')).toHaveTextContent('Auctioneer:Kiran Shah');
  });

  test('nothing for an auction that names none', () => {
    const { container } = render(<AuctionIdentity auction={auctionWith({ auctioneers: [] })} />);

    expect(container.querySelector('[data-slot="auction-auctioneers"]')).toBeNull();
  });
});

describe('a live row', () => {
  const live = (round: Auction['round']) =>
    auctionWith({
      statusName: 'LIVE',
      settings: { currency: 'INR' },
      unit: { openingPrice: 10_000 },
      schedule: { startTime: '2026-12-10T09:00:00+05:30', endTime: '2026-12-10T10:00:00+05:30' },
      closesAt: '2026-12-10T10:02:00+05:30',
      round,
    });

  test('says when it really started and how often its close moved', () => {
    const { container } = render(
      <AuctionScheduleCell
        auction={live({ opensAt: '2026-12-10T09:03:00+05:30', extensions: 1 })}
      />,
    );

    const course = container.querySelector('[data-slot="auction-live-course"]');
    expect(course).toHaveTextContent(/started \d{1,2}:\d{2} [AP]M .*, 3 minutes late/);
    expect(course).toHaveTextContent('1 extension');
  });

  test('says nothing more when it runs as scheduled', () => {
    const { container } = render(
      <AuctionScheduleCell
        auction={live({ opensAt: '2026-12-10T09:00:00+05:30', extensions: 0 })}
      />,
    );

    expect(container.querySelector('[data-slot="auction-live-course"]')).toBeNull();
  });

  test('shows the standing price under the opening price', () => {
    const { container } = render(<AuctionPriceCell auction={live({ standingPrice: 10_200 })} />);

    expect(container.querySelector('[data-slot="auction-live-price"]')).toHaveTextContent(
      'Standing ₹10,200.00',
    );
  });

  test('an auction that is not live shows its opening price only', () => {
    const closed = auctionWith({
      statusName: 'CLOSED',
      settings: { currency: 'INR' },
      unit: { openingPrice: 10_000 },
      round: { standingPrice: 48_000 },
    });

    const { container } = render(<AuctionPriceCell auction={closed} />);

    expect(container.querySelector('[data-slot="auction-live-price"]')).toBeNull();
    expect(container).toHaveTextContent('₹10,000.00');
  });
});
