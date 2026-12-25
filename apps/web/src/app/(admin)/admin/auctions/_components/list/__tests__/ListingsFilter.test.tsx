import { searchAuctionListings, type AuctionListing, type Page } from '@oxneer/api';
import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { newQueryClient, refused, renderOnPage } from '../../../testing/auction-testing';
import { ListingsCheckList } from '../ListingsFilter';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  searchAuctionListings: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const searched = jest.mocked(searchAuctionListings);

const PHONE: AuctionListing = {
  id: 'listing-phone',
  name: 'Phone lot',
  category: { id: 'c1', name: 'Electronics' },
  subCategory: { id: 's1', name: 'Mobile' },
};
const TRACTOR: AuctionListing = { id: 'listing-tractor', name: 'Tractor' };

function pageOf(listings: AuctionListing[], totalRecords = listings.length): Page<AuctionListing> {
  return { content: listings, page: { totalRecords } } as Page<AuctionListing>;
}

const NAMES = new Map([['listing-tractor', 'Tractor']]);
let client: QueryClient;

beforeEach(() => {
  jest.resetAllMocks();
  client = newQueryClient();
  searched.mockResolvedValue(pageOf([PHONE, TRACTOR]));
});

afterEach(() => client.clear());

/** The check list holding its own value, as the filter bar does; `chosen` notes each change. */
function renderList(initial: string[] = []) {
  const chosen = jest.fn();
  function Held() {
    const [value, setValue] = useState(initial);
    return (
      <ListingsCheckList
        value={value}
        names={NAMES}
        onChange={(ids) => {
          chosen(ids);
          setValue(ids);
        }}
      />
    );
  }
  renderOnPage(client, <Held />);
  return chosen;
}

test('shows the first listings by name, each with where it is filed, and ticks one', async () => {
  const chosen = renderList();

  const phone = await screen.findByRole('checkbox', { name: /Phone lot/ });
  expect(searched).toHaveBeenCalledWith(expect.anything(), { phrase: '', size: 20 });
  expect(screen.getByText('Electronics · Mobile')).toBeInTheDocument();

  await userEvent.click(phone);

  expect(chosen).toHaveBeenCalledWith(['listing-phone']);
  expect(screen.getByRole('checkbox', { name: /Phone lot/ })).toBeChecked();
});

test('what is typed is searched for on the backend, once the typing has stopped', async () => {
  renderList();
  await screen.findByRole('checkbox', { name: /Phone lot/ });
  searched.mockResolvedValue(pageOf([TRACTOR]));

  await userEvent.type(screen.getByLabelText('Search listings by name'), 'trac');

  await waitFor(() =>
    expect(searched).toHaveBeenLastCalledWith(expect.anything(), { phrase: 'trac', size: 20 }),
  );
  // One read for the whole word, not one for each letter.
  expect(searched).toHaveBeenCalledTimes(2);
  await waitFor(() =>
    expect(screen.queryByRole('checkbox', { name: /Phone lot/ })).not.toBeInTheDocument(),
  );
});

test('a chosen listing stays on top, by its name, whatever is searched for; it can be unticked', async () => {
  searched.mockResolvedValue(pageOf([PHONE]));
  const chosen = renderList(['listing-tractor']);

  await screen.findByRole('checkbox', { name: /Phone lot/ });
  const boxes = screen.getAllByRole('checkbox');
  expect(boxes[0]).toHaveAccessibleName('Tractor');
  expect(boxes[0]).toBeChecked();
  expect(screen.getByText('1 chosen')).toBeInTheDocument();

  await userEvent.click(boxes[0]!);
  expect(chosen).toHaveBeenCalledWith([]);
});

test('a chosen listing among the results is listed once', async () => {
  renderList(['listing-tractor']);

  await screen.findByRole('checkbox', { name: /Phone lot/ });

  expect(screen.getAllByRole('checkbox', { name: 'Tractor' })).toHaveLength(1);
});

test('"Clear" unticks them all', async () => {
  const chosen = renderList(['listing-tractor']);
  await screen.findByRole('checkbox', { name: /Phone lot/ });

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

  expect(chosen).toHaveBeenCalledWith([]);
});

test('more listings than are shown: it says how many, and to search', async () => {
  searched.mockResolvedValue(pageOf([PHONE, TRACTOR], 1246));
  renderList();

  expect(await screen.findByText('First 20 of 1,246: search to narrow')).toBeInTheDocument();
});

test('nothing found says what was searched for', async () => {
  renderList();
  await screen.findByRole('checkbox', { name: /Phone lot/ });
  searched.mockResolvedValue(pageOf([]));

  await userEvent.type(screen.getByLabelText('Search listings by name'), 'zzz');

  expect(await screen.findByText('No listing matches “zzz”')).toBeInTheDocument();
});

test('a failed read says so and can be tried again', async () => {
  searched.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something went wrong'));
  renderList();

  expect(await screen.findByRole('alert')).toHaveTextContent('The listings could not be read.');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByRole('checkbox', { name: /Phone lot/ })).toBeInTheDocument();
});
