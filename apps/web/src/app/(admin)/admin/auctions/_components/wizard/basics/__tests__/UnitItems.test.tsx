import { useState } from 'react';
import {
  getAuction,
  getAuctionListing,
  getSetupSummary,
  searchAuctionListings,
  type Auction,
  type AuctionListing,
} from '@oxneer/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import type { SelectedListing } from '../../../../_lib/wizard/types';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { UnitItems } from '../UnitItems';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  getAuctionListing: jest.fn(),
  searchAuctionListings: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://localhost:8090' }));
// The listing's own page is another feature's: here it only has to be asked for.
jest.mock('../../../../../listings/_components/ListingViewDialog', () => ({
  ListingViewDialog: ({ listingId }: { listingId: string | null }) =>
    listingId ? <p>Viewing listing {listingId}</p> : null,
}));

const readAuction = jest.mocked(getAuction);
const readSummary = jest.mocked(getSetupSummary);
const readListing = jest.mocked(getAuctionListing);
const searchListings = jest.mocked(searchAuctionListings);

const listing = (id: string, name: string, free: number): AuctionListing =>
  ({
    id,
    name,
    description: `${name}, described`,
    category: { id: 'cat-1', name: 'Electronics' },
    subCategory: { id: 'sub-1', name: 'Mobile', category: { id: 'cat-1' } },
    quantity: { available: free },
  }) as AuctionListing;
const PHONE = listing('listing-1', 'iPhone X', 3);
const COVER = listing('listing-2', 'Phone cover', 5);

function answerListings(listings: AuctionListing[]) {
  searchListings.mockImplementation(async (_api, { phrase = '' } = {}) => {
    const content = listings.filter((one) =>
      (one.name ?? '').toLowerCase().includes(phrase.toLowerCase()),
    );
    return {
      content,
      page: { totalRecords: content.length },
    } as Awaited<ReturnType<typeof searchAuctionListings>>;
  });
  readListing.mockImplementation(async (_api, id) => {
    const found = listings.find((one) => one.id === id);
    if (!found) throw refused(404, 'listing-not-found', 'Listing not found');
    return found;
  });
}

function ItemsOnForm({
  picked,
  single,
  error,
  onItems,
  onFirstPick,
}: {
  picked: SelectedListing[];
  single: boolean;
  error?: string;
  onItems: (items: SelectedListing[]) => void;
  onFirstPick: (name: string) => void;
}) {
  const [items, setItems] = useState(picked);
  return (
    <UnitItems
      items={items}
      single={single}
      error={error}
      onFirstPick={onFirstPick}
      onChange={(next) => {
        setItems(next);
        onItems(next);
      }}
    />
  );
}

/** The saved auction the screen belongs to, or none for a new one. */
function showItems({
  picked = [],
  single = true,
  error,
  savedUnit,
}: {
  picked?: SelectedListing[];
  single?: boolean;
  error?: string;
  savedUnit?: Auction['unit'];
} = {}) {
  const onItems = jest.fn();
  const onFirstPick = jest.fn();
  const form = (
    <ItemsOnForm
      picked={picked}
      single={single}
      error={error}
      onItems={onItems}
      onFirstPick={onFirstPick}
    />
  );
  if (savedUnit === undefined) {
    renderOnPage(newQueryClient(), <NewAuctionSetupProvider>{form}</NewAuctionSetupProvider>);
  } else {
    const opened = {
      data: { ...auctionIn('DRAFT'), updateAllowed: true, unit: savedUnit },
      etag: '"1"',
    };
    readAuction.mockResolvedValue(opened);
    renderOnPage(
      newQueryClient(),
      <AuctionSetupProvider opened={opened}>{form}</AuctionSetupProvider>,
    );
  }
  return { onItems, onFirstPick, user: userEvent.setup() };
}

const search = () => screen.getByRole('combobox', { name: 'Search listings' });
const rows = () =>
  within(screen.getByRole('list', { name: 'Listings of the unit' })).getAllByRole('listitem');

beforeAll(prepareJsdomForMenus);
beforeEach(() => {
  jest.resetAllMocks();
  readSummary.mockResolvedValue({ publishable: false, steps: {} });
  answerListings([PHONE, COVER]);
});

describe('picking the listings of a unit', () => {
  test('the search asks for listings with free stock and says how much each has', async () => {
    const { user } = showItems();

    await user.click(search());

    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('iPhone X3 free'),
      expect.stringContaining('Phone cover5 free'),
    ]);
    expect(searchListings).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ phrase: '', withFreeStock: true }),
    );
  });

  test('what is typed narrows it', async () => {
    const { user } = showItems();

    await user.type(search(), 'cover');

    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(searchListings).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ phrase: 'cover' }),
    );
  });

  test('the first pick is one of the listing, with its sub-category, and names the unit', async () => {
    const { user, onItems, onFirstPick } = showItems();

    await user.click(search());
    await user.click(await screen.findByRole('option', { name: /iPhone X/ }));

    expect(onItems).toHaveBeenLastCalledWith([
      {
        id: 'listing-1',
        name: 'iPhone X',
        description: 'iPhone X, described',
        quantity: '1',
        subCategory: {
          id: 'sub-1',
          name: 'Mobile',
          categoryId: 'cat-1',
          categoryName: 'Electronics',
        },
      },
    ]);
    expect(onFirstPick).toHaveBeenCalledWith('iPhone X');
  });

  test('a single unit holds one listing: another pick replaces it', async () => {
    const { user, onItems } = showItems({
      picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
    });

    await user.click(search());
    await user.click(await screen.findByRole('option', { name: /Phone cover/ }));

    expect(onItems.mock.lastCall?.[0]).toEqual([expect.objectContaining({ id: 'listing-2' })]);
  });

  test('a bundle takes another listing beside the first, and none twice', async () => {
    const { user, onItems } = showItems({
      single: false,
      picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
    });

    await user.click(search());
    const phone = await screen.findByRole('option', { name: /iPhone X/ });
    expect(phone).toHaveAttribute('aria-selected', 'true');
    await user.click(phone);
    expect(onItems).not.toHaveBeenCalled();

    await user.click(screen.getByRole('option', { name: /Phone cover/ }));
    expect(onItems.mock.lastCall?.[0]).toEqual([
      expect.objectContaining({ id: 'listing-1', quantity: '2' }),
      expect.objectContaining({ id: 'listing-2', quantity: '1' }),
    ]);
  });

  test('no listing has free stock: said so', async () => {
    answerListings([]);
    const { user } = showItems();

    await user.click(search());

    expect(await screen.findByText(/No listing has free stock/)).toBeInTheDocument();
  });

  test('the search failed: said in the list, with a way to read again', async () => {
    searchListings.mockRejectedValue(refused(500, 'internal-server-error', 'Something broke'));
    const { user } = showItems();

    await user.click(search());

    expect(await screen.findByText('The listings could not be read.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('the listings a unit holds', () => {
  test('a new auction can take what is free of a listing', async () => {
    showItems({ picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }] });

    expect(await screen.findByText('Up to 3 can be taken')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Quantity of iPhone X' })).toHaveAttribute(
      'max',
      '3',
    );
  });

  test('a saved unit can take what is free and what it holds already', async () => {
    showItems({
      picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
      savedUnit: {
        id: 'unit-1',
        type: { SINGLE_UNIT: 'Single Item (Atomic)' },
        name: 'Two phones',
        item: { id: 'listing-1', name: 'iPhone X', quantity: 2 },
        openingPrice: 100,
      } as Auction['unit'],
    });

    expect(await screen.findByText('Up to 5 can be taken')).toBeInTheDocument();
  });

  test('more than can be taken is marked on the row; the backend still judges the save', async () => {
    const { user, onItems } = showItems({
      picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
    });
    await screen.findByText('Up to 3 can be taken');
    const quantity = screen.getByRole('spinbutton', { name: 'Quantity of iPhone X' });

    await user.clear(quantity);
    await user.type(quantity, '4');

    expect(onItems.mock.lastCall?.[0]).toEqual([expect.objectContaining({ quantity: '4' })]);
    expect(screen.getByText('Only 3 can be taken')).toBeInTheDocument();
    expect(quantity).toHaveAttribute('aria-invalid', 'true');
  });

  test('a listing is taken out again, and a bundle is emptied at once', async () => {
    const { user, onItems } = showItems({
      single: false,
      picked: [
        { id: 'listing-1', name: 'iPhone X', quantity: '1' },
        { id: 'listing-2', name: 'Phone cover', quantity: '2' },
      ],
    });
    expect(rows()).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Remove iPhone X' }));
    expect(onItems.mock.lastCall?.[0]).toEqual([expect.objectContaining({ id: 'listing-2' })]);
  });

  test('"Clear all listings" empties a bundle', async () => {
    const { user, onItems } = showItems({
      single: false,
      picked: [
        { id: 'listing-1', name: 'iPhone X', quantity: '1' },
        { id: 'listing-2', name: 'Phone cover', quantity: '2' },
      ],
    });

    await user.click(screen.getByRole('button', { name: 'Clear all listings' }));

    expect(onItems).toHaveBeenLastCalledWith([]);
  });

  test('the name opens the listing itself', async () => {
    const { user } = showItems({ picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '1' }] });

    await user.click(screen.getByRole('button', { name: 'iPhone X' }));

    expect(screen.getByText('Viewing listing listing-1')).toBeInTheDocument();
  });

  test('why the listings can’t be saved is said under them', () => {
    showItems({
      picked: [{ id: 'listing-1', name: 'iPhone X', quantity: '9' }],
      error: 'Not enough quantity available for auction',
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Not enough quantity available for auction',
    );
  });
});
