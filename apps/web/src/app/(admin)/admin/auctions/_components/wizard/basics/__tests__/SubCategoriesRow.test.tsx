import { useState } from 'react';
import {
  getAuction,
  getSetupSummary,
  listSubCategories,
  type SubCategoryOption,
} from '@oxneer/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import type { PickedSubCategory } from '../../../../_lib/wizard/types';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { SubCategoriesRow } from '../SubCategoriesRow';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  listSubCategories: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readMaster = jest.mocked(listSubCategories);

const option = (id: string, name: string, categoryId: string, categoryName: string) =>
  ({ id, name, icon: null, category: { id: categoryId, name: categoryName } }) as SubCategoryOption;
const MASTER = [
  option('s-mob', 'Mobiles', 'c-el', 'Electronics'),
  option('s-tv', 'Televisions', 'c-el', 'Electronics'),
  option('s-van', 'Vans', 'c-veh', 'Vehicles'),
];
const MOBILES: PickedSubCategory = {
  id: 's-mob',
  name: 'Mobiles',
  categoryId: 'c-el',
  categoryName: 'Electronics',
};
const VANS: PickedSubCategory = {
  id: 's-van',
  name: 'Vans',
  categoryId: 'c-veh',
  categoryName: 'Vehicles',
};

function RowOnForm({
  start,
  error,
  onPicked,
}: {
  start: PickedSubCategory[];
  error?: string;
  onPicked: (picked: PickedSubCategory[]) => void;
}) {
  const [picked, setPicked] = useState(start);
  return (
    <SubCategoriesRow
      picked={picked}
      error={error}
      onChange={(next) => {
        setPicked(next);
        onPicked(next);
      }}
    />
  );
}

function showRow({
  picked = [],
  error,
  published,
}: {
  picked?: PickedSubCategory[];
  error?: string;
  /** Whether the saved auction is published; left out, the auction is a new one. */
  published?: boolean;
} = {}) {
  const onPicked = jest.fn();
  const row = <RowOnForm start={picked} error={error} onPicked={onPicked} />;
  if (published === undefined) {
    renderOnPage(newQueryClient(), <NewAuctionSetupProvider>{row}</NewAuctionSetupProvider>);
  } else {
    const opened = {
      data: { ...auctionIn(published ? 'PUBLISHED' : 'DRAFT'), updateAllowed: !published },
      etag: '"1"',
    };
    jest.mocked(getAuction).mockResolvedValue(opened);
    jest.mocked(getSetupSummary).mockResolvedValue({} as never);
    renderOnPage(
      newQueryClient(),
      <AuctionSetupProvider opened={opened}>{row}</AuctionSetupProvider>,
    );
  }
  return { onPicked, user: userEvent.setup() };
}

const categories = () => screen.getByRole('combobox', { name: 'Categories' });
const subCategories = () => screen.getByRole('combobox', { name: 'Sub-categories' });
const offered = () => screen.getAllByRole('option').map((one) => one.textContent);

beforeAll(prepareJsdomForMenus);
beforeEach(() => {
  jest.clearAllMocks();
  readMaster.mockResolvedValue(MASTER);
});

test('nothing chosen: the sub-categories wait for a category', async () => {
  const { user } = showRow();
  await waitFor(() => expect(readMaster).toHaveBeenCalled());

  expect(within(categories()).getByText('Choose categories')).toBeInTheDocument();
  expect(within(subCategories()).getByText('Choose a category first')).toBeInTheDocument();
  expect(screen.getByText('0 of 15 chosen.')).toBeInTheDocument();

  await user.click(subCategories());
  expect(screen.getByText('Choose a category first.')).toBeInTheDocument();
});

test('a category is chosen first, then one of its sub-categories', async () => {
  const { user, onPicked } = showRow();

  await user.click(categories());
  await user.click(await screen.findByRole('option', { name: /Electronics/ }));
  await user.keyboard('{Escape}');
  await user.click(subCategories());

  expect(offered()).toEqual([
    expect.stringContaining('Mobiles'),
    expect.stringContaining('Televisions'),
  ]);
  await user.click(screen.getByRole('option', { name: /Mobiles/ }));

  expect(onPicked).toHaveBeenLastCalledWith([MOBILES]);
  expect(screen.getByText('1 of 15 chosen.')).toBeInTheDocument();
});

test('what a saved auction is listed under is shown, with its categories chosen', async () => {
  const renamed = { ...MOBILES, name: 'Mobile phones' };
  showRow({ picked: [renamed, VANS], published: false });

  // The name the auction holds, not the one the master data has by now.
  expect(within(subCategories()).getByText('Mobile phones')).toBeInTheDocument();
  expect(within(subCategories()).getByText('Vans')).toBeInTheDocument();
  expect(await within(categories()).findByText('Electronics')).toBeInTheDocument();
  expect(within(categories()).getByText('Vehicles')).toBeInTheDocument();
  expect(screen.getByText('2 of 15 chosen.')).toBeInTheDocument();
});

test('taking a category out takes its sub-categories out', async () => {
  const { user, onPicked } = showRow({ picked: [MOBILES, VANS], published: false });
  await within(categories()).findByText('Electronics');

  await user.click(within(categories()).getByRole('button', { name: 'Remove Electronics' }));

  expect(onPicked).toHaveBeenLastCalledWith([VANS]);
  expect(within(subCategories()).queryByText('Mobiles')).not.toBeInTheDocument();
});

test('a sub-category is taken out on its own', async () => {
  const { user, onPicked } = showRow({ picked: [MOBILES, VANS], published: false });

  await user.click(within(subCategories()).getByRole('button', { name: 'Remove Vans' }));

  expect(onPicked).toHaveBeenLastCalledWith([MOBILES]);
});

test('a sixteenth is not taken: the row says why', async () => {
  const many = Array.from({ length: 15 }, (_, index) =>
    option(`s-${index}`, `Lot ${String(index).padStart(2, '0')}`, 'c-el', 'Electronics'),
  );
  readMaster.mockResolvedValue([...many, option('s-16', 'One more', 'c-el', 'Electronics')]);
  const picked = many.map((one) => ({
    id: one.id ?? '',
    name: one.name ?? '',
    categoryId: 'c-el',
    categoryName: 'Electronics',
  }));
  const { user, onPicked } = showRow({ picked, published: false });
  await within(categories()).findByText('Electronics');

  await user.click(subCategories());
  await user.click(await screen.findByRole('option', { name: /One more/ }));

  expect(onPicked).not.toHaveBeenCalled();
  expect(screen.getByText('15 of 15 chosen. Take one out to choose another.')).toBeInTheDocument();
});

test('what is wrong with the choice is said under it', async () => {
  showRow({ error: 'Choose at least one sub-category for the auction to be listed under.' });

  expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one sub-category');
});

test('the categories could not be read: said in place, and read again on request', async () => {
  readMaster.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something failed'));
  const { user } = showRow({ picked: [MOBILES], published: false });

  expect(await screen.findByText('The categories could not be read.')).toBeInTheDocument();
  // What is chosen stays in view meanwhile.
  expect(within(subCategories()).getByText('Mobiles')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Try again' }));

  await waitFor(() => expect(readMaster).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect(screen.queryByText('The categories could not be read.')).not.toBeInTheDocument(),
  );
});

test('a chosen one the master data no longer has is named, so the person knows which to take out', async () => {
  const gone = { id: 's-old', name: 'Pagers', categoryId: 'c-el', categoryName: 'Electronics' };
  const { user, onPicked } = showRow({ picked: [MOBILES, gone], published: false });

  expect(
    await screen.findByText('No longer in the catalogue: Pagers. Take it out to save.'),
  ).toBeInTheDocument();

  await user.click(within(subCategories()).getByRole('button', { name: 'Remove Pagers' }));

  expect(onPicked).toHaveBeenLastCalledWith([MOBILES]);
  expect(screen.queryByText(/No longer in the catalogue/)).not.toBeInTheDocument();
});

test('once published, what the auction is listed under is only shown', async () => {
  showRow({ picked: [MOBILES, VANS], published: true });

  const list = screen.getByRole('list', { name: 'Sub-categories of this auction' });
  expect(
    within(list)
      .getAllByRole('listitem')
      .map((one) => one.textContent),
  ).toEqual(['Mobiles · Electronics', 'Vans · Vehicles']);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
