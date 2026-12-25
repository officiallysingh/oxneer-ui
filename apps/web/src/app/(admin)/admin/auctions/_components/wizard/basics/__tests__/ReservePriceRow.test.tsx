import { useState } from 'react';
import { getAuction, getSetupSummary, type Auction } from '@oxneer/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import { initialWizardState, type BasicsState } from '../../../../_lib/wizard/types';
import { auctionIn, newQueryClient, renderOnPage } from '../../../../testing/auction-testing';
import { ReservePriceRow } from '../ReservePriceRow';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const FIRST_ACCEPTANCE = {
  mechanism: { CLOCKED: 'Clocked' },
  format: { FIRST_ACCEPTANCE: 'First acceptance' },
} as unknown as Auction['protocol'];

function RowOnForm({ start, error }: { start: Partial<BasicsState>; error?: string }) {
  const [form, setForm] = useState<BasicsState>({ ...initialWizardState.basics, ...start });
  return (
    <ReservePriceRow
      form={form}
      onChange={(patch) => setForm((before) => ({ ...before, ...patch }))}
      error={error}
      currencySymbol="₹"
    />
  );
}

function showRow({
  start = {},
  error,
  protocol,
}: {
  start?: Partial<BasicsState>;
  error?: string;
  /** The protocol of the saved auction; left out, the auction is a new one. */
  protocol?: Auction['protocol'];
} = {}) {
  const row = <RowOnForm start={start} error={error} />;
  if (protocol === undefined) {
    renderOnPage(newQueryClient(), <NewAuctionSetupProvider>{row}</NewAuctionSetupProvider>);
  } else {
    const opened = { data: { ...auctionIn('DRAFT'), updateAllowed: true, protocol }, etag: '"1"' };
    jest.mocked(getAuction).mockResolvedValue(opened);
    jest.mocked(getSetupSummary).mockResolvedValue({} as never);
    renderOnPage(
      newQueryClient(),
      <AuctionSetupProvider opened={opened}>{row}</AuctionSetupProvider>,
    );
  }
  return userEvent.setup();
}

const reserveSwitch = () => screen.getByRole('switch');
const amount = () => screen.queryByRole('spinbutton', { name: 'Reserve price' });

test('off: only the switch, which says there is no reserve price', () => {
  showRow();

  expect(reserveSwitch()).not.toBeChecked();
  expect(screen.getByText('No reserve price')).toBeInTheDocument();
  expect(amount()).not.toBeInTheDocument();
  expect(
    screen.queryByRole('radiogroup', { name: 'Who sees the reserve' }),
  ).not.toBeInTheDocument();
});

test('switched on: the amount and who sees it can be given', async () => {
  const user = showRow();

  await user.click(reserveSwitch());

  expect(screen.getByText('Reserve price on')).toBeInTheDocument();
  expect(amount()).toBeInTheDocument();
  expect(screen.getByText('Add the amount you want to protect.')).toBeInTheDocument();
  expect(screen.getByText('Shown once met')).toBeInTheDocument();
});

test('the typed amount is said back with who sees it', () => {
  showRow({
    start: {
      reserveEnabled: true,
      reserveAmount: '50000',
      reserveVisibility: 'MET_ONLY',
      currencyUnit: 'INR',
    },
  });

  expect(screen.getByText(/50,000.*bidders see it once it is met/)).toBeInTheDocument();
});

test('a purchase calls it a maximum price and speaks of suppliers', () => {
  showRow({ start: { direction: 'REVERSE', reserveEnabled: true, reserveAmount: '40000' } });

  expect(screen.getByText('Maximum price on')).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Maximum price' })).toHaveValue(40000);
  expect(screen.getByText('Suppliers do not see it.')).toBeInTheDocument();
});

test('a refusal is said at the amount', () => {
  const sentence =
    'The amount ₹5000.005 of Reserve Price Policy has more decimals than the currency allows (2)';
  showRow({ start: { reserveEnabled: true, reserveAmount: '50000.005' }, error: sentence });

  expect(amount()).toBeInvalid();
  expect(amount()).toHaveAccessibleDescription(sentence);
});

test('a first acceptance clock takes none: the row says so and offers no switch', () => {
  showRow({ protocol: FIRST_ACCEPTANCE });

  expect(screen.getByText(/first to accept the price wins/)).toBeInTheDocument();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

test('one set before the clock was chosen stays, to be switched off', async () => {
  const user = showRow({
    protocol: FIRST_ACCEPTANCE,
    start: { reserveEnabled: true, reserveAmount: '50000' },
  });

  expect(screen.getByText(/takes no reserve price\. Switch it off and save/)).toBeInTheDocument();
  await user.click(reserveSwitch());

  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

test('another mechanism of a saved auction takes one', () => {
  showRow({ protocol: { mechanism: { OPEN: 'Open' } } as unknown as Auction['protocol'] });

  expect(reserveSwitch()).toBeInTheDocument();
});
