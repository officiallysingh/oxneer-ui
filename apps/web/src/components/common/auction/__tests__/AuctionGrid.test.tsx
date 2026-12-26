import { render, screen, within } from '@testing-library/react';

import AuctionGrid from '../AuctionGrid';
import { NO_FILTERS, type AuctionBrowse } from '../browse-filters';

jest.mock('@/hooks/useCategories', () => ({
  useCategories: () => [],
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const IN_TWO_DAYS = new Date(Date.now() + 48 * 3_600_000).toISOString();

const AUCTION = {
  id: 'auction-1',
  title: 'Tractor of 2019',
  status: { type: { PUBLISHED: 'Published' } },
  direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
  accessibility: { PUBLIC: 'Public - Any registered user can view and participate' },
  settings: { currency: 'INR' },
  categories: [],
  subCategories: [],
  unit: {
    type: { SINGLE_UNIT: 'Single Item (Atomic)' },
    item: { id: 'listing-1', name: 'Tractor', quantity: 1 },
    openingPrice: 10000,
  },
  schedule: { startTime: IN_TWO_DAYS, endTime: IN_TWO_DAYS },
  closesAt: IN_TWO_DAYS,
} as unknown as AuctionBrowse['auctions'][number];

function browseWith(part: Partial<AuctionBrowse>): AuctionBrowse {
  return {
    filters: NO_FILTERS,
    isFiltered: false,
    changeFilters: jest.fn(),
    clearFilters: jest.fn(),
    auctions: [AUCTION],
    totalRecords: 30,
    totalPages: 3,
    pageIndex: 1,
    setPageIndex: jest.fn(),
    isLoading: false,
    isReadingAnother: false,
    problem: null,
    hasCardsReadBefore: true,
    readAgain: jest.fn(),
    ...part,
  };
}

const cards = () => screen.getByRole('list', { name: 'Auctions' });

describe('the browse grid while another page or filter is on its way', () => {
  it('says that the cards on the screen are being replaced', () => {
    render(<AuctionGrid browse={browseWith({ isReadingAnother: true })} />);

    expect(cards()).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Tractor of 2019')).toBeInTheDocument();
  });

  it('says nothing of it once the cards are those asked for', () => {
    render(<AuctionGrid browse={browseWith({ isReadingAnother: false })} />);

    expect(cards()).toHaveAttribute('aria-busy', 'false');
  });
});

describe('the two dates of the filters', () => {
  it('each keeps its name once a date is set: the date alone would not say which it is', () => {
    const filters = { ...NO_FILTERS, fromDate: '2026-12-26', tillDate: '2027-01-03' };
    render(<AuctionGrid browse={browseWith({ filters, isFiltered: true })} />);

    const from = screen.getByRole('group', { name: 'Starts from' });
    const by = screen.getByRole('group', { name: 'Starts by' });
    expect(within(from).getByRole('button')).toHaveTextContent('26');
    expect(within(by).getByRole('button')).toHaveTextContent('2027');
    expect(from).toHaveTextContent('Starts from');
  });
});
