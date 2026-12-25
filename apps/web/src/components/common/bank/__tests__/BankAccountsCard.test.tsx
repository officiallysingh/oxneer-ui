import {
  changeOwnBankAccount,
  listBanks,
  listOwnBankAccounts,
  removeOwnBankAccount,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { BankAccountsCard } from '../BankAccountsCard';
import {
  BANKS,
  CURRENT,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
  SAVINGS,
} from '../testing/bank-testing';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  changeOwnBankAccount: jest.fn(),
  listBanks: jest.fn(),
  listOwnBankAccounts: jest.fn(),
  removeOwnBankAccount: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://api.test' }));

const readAccounts = jest.mocked(listOwnBankAccounts);
const readBanks = jest.mocked(listBanks);
const change = jest.mocked(changeOwnBankAccount);
const remove = jest.mocked(removeOwnBankAccount);

let client: QueryClient;

beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  client = newQueryClient();
  readAccounts.mockResolvedValue([CURRENT, SAVINGS]);
  readBanks.mockResolvedValue(BANKS);
  change.mockResolvedValue(undefined);
  remove.mockResolvedValue(undefined);
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

const showCard = () => renderOnPage(client, <BankAccountsCard />);
/** The rows of the accounts, once the rows of the loading state have gone. */
const rows = () =>
  waitFor(() => {
    expect(screen.queryByRole('list', { name: 'Loading bank accounts' })).not.toBeInTheDocument();
    return screen.getAllByRole('listitem');
  });

async function openMenuOf(label: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Actions for ${label}` }));
}

describe('the list', () => {
  test('shows the primary account first, and only the last digits of a number', async () => {
    showCard();

    const [first, second] = await rows();

    expect(within(first!).getByText('HDFC Bank')).toBeInTheDocument();
    expect(within(first!).getByText('Primary')).toBeInTheDocument();
    expect(within(first!).getByText('•••• 3004')).toBeInTheDocument();
    expect(within(first!).getByText('IFSC HDFC0001234')).toBeInTheDocument();
    expect(within(second!).getByText('ICICI Bank')).toBeInTheDocument();
    expect(within(second!).queryByText('Primary')).not.toBeInTheDocument();
    expect(screen.queryByText(/501002003004/)).not.toBeInTheDocument();
  });

  test('still shows the accounts when the banks do not load', async () => {
    readBanks.mockRejectedValue(refused(500, 'internal-server-error', 'Something broke'));

    showCard();

    expect(await rows()).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('says when the accounts do not load, and reads them again', async () => {
    readAccounts.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something broke'));

    showCard();

    expect(await screen.findByRole('alert')).toHaveTextContent('Something broke');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await rows()).toHaveLength(2);
  });

  test('with no account it invites to add the first one, which is the primary', async () => {
    readAccounts.mockResolvedValue([]);

    showCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Add bank account' }));

    const dialog = await screen.findByRole('dialog', { name: 'Add bank account' });
    const primary = within(dialog).getByRole('switch', { name: 'Set as primary account' });
    expect(primary).toBeChecked();
    expect(primary).toBeDisabled();
  });

  test('says when none of the accounts is primary', async () => {
    readAccounts.mockResolvedValue([CURRENT, { ...SAVINGS, primary: false }]);

    showCard();

    expect(await screen.findByText(/None of your accounts is primary/)).toBeInTheDocument();
  });
});

describe('the actions of an account', () => {
  test('another account is made primary', async () => {
    showCard();

    await openMenuOf('ICICI Bank •••• 7788');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Make primary' }));

    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(expect.anything(), CURRENT.id, { primary: true }),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'ICICI Bank •••• 7788 is now your primary account',
      ),
    );
    expect(readAccounts).toHaveBeenCalledTimes(2);
  });

  test('while one action runs, the other accounts wait for it', async () => {
    let finish: () => void = () => undefined;
    change.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    showCard();

    await openMenuOf('ICICI Bank •••• 7788');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Make primary' }));

    const menuButtons = await screen.findAllByRole('button', { name: /^Actions for / });
    expect(menuButtons.length).toBeGreaterThan(1);
    for (const button of menuButtons) expect(button).toBeDisabled();

    finish();
    await waitFor(() => {
      for (const button of screen.getAllByRole('button', { name: /^Actions for / })) {
        expect(button).toBeEnabled();
      }
    });
    expect(change).toHaveBeenCalledTimes(1);
  });

  test('the primary account has no "Make primary"', async () => {
    showCard();

    await openMenuOf('HDFC Bank •••• 3004');

    expect(await screen.findByRole('menuitem', { name: 'Edit details' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Make primary' })).not.toBeInTheDocument();
  });

  test('the cheque image is shown from its address', async () => {
    showCard();

    await openMenuOf('HDFC Bank •••• 3004');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'View cheque' }));

    const cheque = await screen.findByRole('img', {
      name: 'Cancelled cheque of HDFC Bank •••• 3004',
    });
    expect(cheque).toHaveAttribute('src', `http://api.test${SAVINGS.cancelCheckUrl}`);
  });

  test('removing says that an auction keeps the account, and removes it', async () => {
    showCard();

    await openMenuOf('ICICI Bank •••• 7788');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove account…' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Remove ICICI Bank •••• 7788?',
    });
    expect(dialog).toHaveTextContent(
      'An auction you have entered keeps the account as you gave it there.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove account' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(expect.anything(), CURRENT.id));
    expect(change).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  test('removing the primary account first makes the chosen other one primary', async () => {
    showCard();

    await openMenuOf('HDFC Bank •••• 3004');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove account…' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('radio', { name: /ICICI Bank •••• 7788/ })).toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove account' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(expect.anything(), SAVINGS.id));
    expect(change).toHaveBeenCalledWith(expect.anything(), CURRENT.id, { primary: true });
    expect(change.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0]!);
  });

  test('a removal the backend refuses is said, and the dialog stays', async () => {
    remove.mockRejectedValue(refused(404, 'bank-detail-not-found', 'Bank detail not found'));

    showCard();
    await openMenuOf('ICICI Bank •••• 7788');
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove account…' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove account' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Bank detail not found'));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
