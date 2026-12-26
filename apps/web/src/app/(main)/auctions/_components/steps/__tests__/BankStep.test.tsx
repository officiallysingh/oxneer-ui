/**
 * The bank details step, on accounts shaped as the backend answers them. The calls are mocked
 * here; the step is done against the backend itself in the journeys (`e2e/40-bank.spec.ts`).
 */
import type { ReactNode } from 'react';
import { ApiProblem, listBanks, listOwnBankAccounts, type BankAccount } from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { bankQueries } from '@/components/common/bank';
import {
  BANKS,
  CURRENT,
  prepareJsdomForMenus,
  SAVINGS,
} from '@/components/common/bank/testing/bank-testing';

import type { GivenAccount } from '../../../_lib/bank-step';
import type { ChecklistStep } from '../../../_lib/step-checklist';
import { BankStep, SendBankStep } from '../BankStep';
import { formIdOf } from '../form-id';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listOwnBankAccounts: jest.fn(),
  listBanks: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));
// The dialog that adds an account is track 10's, with tests of its own. Here it only says that
// an account was saved, as it does once the lists of accounts are read again.
jest.mock('@/components/common/bank/BankAccountDialog', () => ({
  BankAccountDialog: (props: { isFirst?: boolean; onSaved?: () => void; onClose: () => void }) => (
    <div data-testid="add-account" data-first={String(props.isFirst)}>
      <button type="button" onClick={() => props.onSaved?.()}>
        Save the new account
      </button>
      <button type="button" onClick={props.onClose}>
        Close the new account
      </button>
    </div>
  ),
}));

const readAccounts = jest.mocked(listOwnBankAccounts);
const readBanks = jest.mocked(listBanks);

const onChoose = jest.fn();
const onSubmit = jest.fn();

const STEP = 'step-bank';
const GIVEN: GivenAccount = {
  id: CURRENT.id,
  bankName: 'ICICI Bank',
  ifscCode: CURRENT.ifscCode,
  accountNo: CURRENT.accountNo,
};
const NEW: BankAccount = { ...CURRENT, id: 'account-new', accountNo: '701002009911' };

const entryWith = (state: ChecklistStep['state'], how: 'COMPLETE' | 'CHANGE' | 'NONE') =>
  ({
    step: { id: STEP, name: 'Refund account' },
    kind: 'BANK_DETAIL_FORM_STEP',
    state,
    work: how === 'NONE' ? { how, why: 'PHASE_OVER' } : { how },
  }) as unknown as ChecklistStep;

const TO_DO = entryWith('PENDING', 'COMPLETE');
const GIVEN_BEFORE = entryWith('COMPLETED', 'CHANGE');

interface Shown {
  entry?: ChecklistStep;
  given?: GivenAccount | null;
  chosenId?: string;
  isSending?: boolean;
}

let client: QueryClient;

function show({ entry = TO_DO, given = null, chosenId, isSending = false }: Shown = {}) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  );
  return render(
    <BankStep
      entry={entry}
      given={given}
      chosenId={chosenId}
      onChoose={onChoose}
      onSubmit={onSubmit}
      isSending={isSending}
    />,
    { wrapper },
  );
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);
const form = () => document.getElementById(formIdOf(STEP)) as HTMLFormElement;
const choice = (name: RegExp) => screen.findByRole('radio', { name });
const SAVINGS_LABEL = /HDFC Bank •••• 3004/;
const CURRENT_LABEL = /ICICI Bank •••• 7788/;

// Radix's radio measures itself inside a form, with what jsdom does not have.
beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  readAccounts.mockReset().mockResolvedValue([CURRENT, SAVINGS]);
  readBanks.mockReset().mockResolvedValue(BANKS);
  onChoose.mockReset();
  onSubmit.mockReset();
});

describe('what the step is for', () => {
  test('is said to everyone', () => {
    show({ entry: entryWith(null, 'NONE') });

    expect(slot('bank-step')).toHaveTextContent(
      'Refunds of what you pay in this auction go to the bank account you give here.',
    );
  });

  test('someone who does not take part has nothing to choose, and no account of theirs is read', () => {
    show({ entry: entryWith(null, 'NONE'), given: GIVEN });

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(slot('bank-given')).not.toBeInTheDocument();
    expect(slot('bank-none-given')).not.toBeInTheDocument();
    expect(readAccounts).not.toHaveBeenCalled();
  });
});

describe('choosing an account', () => {
  test('while the accounts are read a skeleton stands in', () => {
    readAccounts.mockReturnValue(new Promise(() => {}));

    show();

    expect(slot('bank-accounts-skeleton')).toBeInTheDocument();
    expect(form()).toBeNull();
  });

  test('the person’s accounts are offered, the primary first and chosen', async () => {
    show();

    expect(await choice(SAVINGS_LABEL)).toBeChecked();
    expect(await choice(CURRENT_LABEL)).not.toBeChecked();
    const offered = screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'));
    expect(offered).toEqual(['HDFC Bank •••• 3004', 'ICICI Bank •••• 7788']);
    // A whole account number is never shown.
    expect(slot('bank-step')).not.toHaveTextContent(SAVINGS.accountNo);
  });

  test('choosing another tells the page, which keeps the choice', async () => {
    show();

    fireEvent.click(await choice(CURRENT_LABEL));

    expect(onChoose).toHaveBeenCalledWith(CURRENT.id);
  });

  test('the choice the page keeps is the one shown', async () => {
    show({ chosenId: CURRENT.id });

    expect(await choice(CURRENT_LABEL)).toBeChecked();
    expect(await choice(SAVINGS_LABEL)).not.toBeChecked();
  });

  test('sending gives the chosen account’s id, and the browser does not load the form’s address', async () => {
    show({ chosenId: CURRENT.id });
    await choice(CURRENT_LABEL);

    const wentOnToTheBrowser = fireEvent.submit(form());

    expect(onSubmit).toHaveBeenCalledWith(CURRENT.id);
    expect(wentOnToTheBrowser).toBe(false);
  });

  test('sent as it stands, it gives the primary account', async () => {
    show();
    await choice(SAVINGS_LABEL);

    fireEvent.submit(form());

    expect(onSubmit).toHaveBeenCalledWith(SAVINGS.id);
  });

  test('with several accounts and no primary nothing is sent until one is chosen', async () => {
    const scrolled = jest.fn();
    Element.prototype.scrollIntoView = scrolled;
    readAccounts.mockResolvedValue([{ ...SAVINGS, primary: false }, CURRENT]);
    const { rerender } = show();
    expect(await choice(SAVINGS_LABEL)).not.toBeChecked();

    fireEvent.submit(form());

    expect(onSubmit).not.toHaveBeenCalled();
    expect(slot('bank-unpicked')).toHaveTextContent('Choose the account refunds go to.');
    // The shared error box announces itself.
    expect(slot('bank-unpicked')?.querySelector('[role="alert"]')).not.toBeNull();
    // The button is in the dialog's foot: the reason is brought into view.
    expect(scrolled.mock.contexts[0]).toBe(slot('bank-unpicked'));

    fireEvent.click(await choice(CURRENT_LABEL));
    rerender(
      <BankStep
        entry={TO_DO}
        given={null}
        chosenId={CURRENT.id}
        onChoose={onChoose}
        onSubmit={onSubmit}
        isSending={false}
      />,
    );

    expect(slot('bank-unpicked')).not.toBeInTheDocument();
  });

  test('while the step is being sent nothing can be chosen or added', async () => {
    show({ isSending: true });

    expect(await choice(SAVINGS_LABEL)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add another account' })).toBeDisabled();
  });
});

describe('accounts that cannot be read', () => {
  test('say so in the backend’s sentence, and are read again on request', async () => {
    readAccounts.mockRejectedValueOnce(
      new ApiProblem({ status: 503, code: 'unavailable', title: 'x', detail: 'Try again later.' }),
    );

    show();

    const problem = (await waitFor(() => {
      const shown = slot('bank-accounts-problem');
      expect(shown).toBeInTheDocument();
      return shown;
    })) as HTMLElement;
    expect(problem).toHaveTextContent('Try again later.');
    expect(form()).toBeNull();

    fireEvent.click(within(problem).getByRole('button', { name: 'Try again' }));

    expect(await choice(SAVINGS_LABEL)).toBeInTheDocument();
  });
});

describe('someone without a bank account', () => {
  beforeEach(() => readAccounts.mockResolvedValue([]));

  test('is told to add one, which is the one thing the step offers', async () => {
    show();

    expect(await screen.findByText('You have no bank account yet. Add one to do this step.'));
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a bank account' })).toHaveClass('bg-primary');
  });

  test('adds their first account, which the dialog is told', async () => {
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Add a bank account' }));

    expect(screen.getByTestId('add-account')).toHaveAttribute('data-first', 'true');
  });
});

describe('adding an account', () => {
  test('is offered beside the accounts, as a second thing to do', async () => {
    show();
    await choice(SAVINGS_LABEL);

    const add = screen.getByRole('button', { name: 'Add another account' });
    expect(add).not.toHaveClass('bg-primary');
    expect(add).toHaveAttribute('type', 'button');
    expect(screen.queryByTestId('add-account')).not.toBeInTheDocument();

    fireEvent.click(add);

    expect(screen.getByTestId('add-account')).toHaveAttribute('data-first', 'false');
  });

  test('the account that is new once it is saved is chosen', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add another account' }));
    client.setQueryData(bankQueries.own().queryKey, [SAVINGS, CURRENT, NEW]);

    fireEvent.click(screen.getByRole('button', { name: 'Save the new account' }));

    expect(onChoose).toHaveBeenCalledWith(NEW.id);
  });

  test('closed without a new account, the choice stays', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add another account' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save the new account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close the new account' }));

    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.queryByTestId('add-account')).not.toBeInTheDocument();
  });
});

describe('an account given before', () => {
  test('is named, masked, and is the one chosen', async () => {
    show({ entry: GIVEN_BEFORE, given: GIVEN });

    expect(await choice(CURRENT_LABEL)).toBeChecked();
    expect(slot('bank-given')).toHaveTextContent('This auction has ICICI Bank •••• 7788 from you.');
    expect(slot('bank-given')).toHaveAttribute('data-since', 'UNCHANGED');
    expect(slot('bank-given')).not.toHaveTextContent(GIVEN.accountNo);
    expect(slot('bank-given-changed')).not.toBeInTheDocument();
    expect(slot('bank-given-removed')).not.toBeInTheDocument();
  });

  test('is not named while the step is still to do', async () => {
    show({ entry: TO_DO, given: GIVEN });

    await choice(CURRENT_LABEL);
    expect(slot('bank-given')).not.toBeInTheDocument();
  });

  test('changed in the profile since: the auction keeps the earlier details, and takes the new ones on request', async () => {
    readAccounts.mockResolvedValue([SAVINGS, { ...CURRENT, accountNo: '601002000000' }]);

    show({ entry: GIVEN_BEFORE, given: GIVEN });

    await choice(/ICICI Bank •••• 0000/);
    expect(slot('bank-given')).toHaveTextContent('This auction has ICICI Bank •••• 7788 from you.');
    expect(slot('bank-given-changed')).toHaveTextContent(
      'You changed this account in your profile since. The auction keeps the earlier details until you save the account here again.',
    );
    expect(slot('bank-given-removed')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Use the details as they are now' }));

    expect(onSubmit).toHaveBeenCalledWith(CURRENT.id);
  });

  test('while the step is being sent the new details cannot be asked for twice', async () => {
    readAccounts.mockResolvedValue([SAVINGS, { ...CURRENT, accountNo: '601002000000' }]);

    show({ entry: GIVEN_BEFORE, given: GIVEN, isSending: true });

    expect(
      await screen.findByRole('button', { name: 'Use the details as they are now' }),
    ).toBeDisabled();
  });

  test('removed from the profile since: the auction keeps it, and another account is offered', async () => {
    readAccounts.mockResolvedValue([SAVINGS]);

    show({ entry: GIVEN_BEFORE, given: GIVEN });

    expect(await choice(SAVINGS_LABEL)).toBeChecked();
    expect(slot('bank-given-removed')).toHaveTextContent(
      'You removed this account from your profile since. The auction keeps its details until you give it another account.',
    );
    expect(screen.queryByRole('button', { name: 'Use the details as they are now' })).toBeNull();
  });
});

describe('a step that is closed', () => {
  const closed = entryWith('COMPLETED', 'NONE');

  test('shows the account the auction has, masked, with nothing to choose', () => {
    show({ entry: closed, given: GIVEN });

    const given = slot('bank-given') as HTMLElement;
    expect(given).toHaveTextContent('The account this auction has from you');
    expect(given).toHaveTextContent('ICICI Bank');
    expect(given).toHaveTextContent('•••• 7788');
    expect(given).toHaveTextContent('IFSC ICIC0000733');
    expect(given).not.toHaveTextContent(GIVEN.accountNo);
    expect(given).not.toHaveTextContent('Primary');
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(readAccounts).not.toHaveBeenCalled();
  });

  test('with no account given it says so', () => {
    show({ entry: entryWith('PENDING', 'NONE') });

    expect(slot('bank-none-given')).toHaveTextContent('You gave no bank account.');
  });
});

describe('the button in the dialog’s foot', () => {
  const foot = (props: Partial<Parameters<typeof SendBankStep>[0]> = {}) =>
    render(
      <QueryClientProvider client={client}>
        <SendBankStep
          entry={TO_DO}
          given={null}
          chosenId={undefined}
          isSending={false}
          {...props}
        />
      </QueryClientProvider>,
    );
  const button = (name: string) => screen.findByRole('button', { name });

  test('gives the marked account once the person has one, by the step’s form', async () => {
    foot();

    const send = await button('Use this account');
    expect(send).toBeEnabled();
    expect(send).toHaveAttribute('type', 'submit');
    expect(send).toHaveAttribute('form', formIdOf(STEP));
  });

  test('is not there once the accounts could not be read again: the step shows no form then', async () => {
    client.setQueryData(bankQueries.own().queryKey, [CURRENT, SAVINGS]);
    readAccounts.mockRejectedValue(new Error('unreachable'));
    foot();

    await waitFor(() => expect(readAccounts).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Use this account' })).not.toBeInTheDocument(),
    );
  });

  test('is not there while the accounts are read, and not without an account', async () => {
    readAccounts.mockResolvedValue([]);

    foot();

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('for a step done before it waits while the marked account is the one the auction has', async () => {
    foot({ entry: GIVEN_BEFORE, given: GIVEN });

    expect(await button('Save changes')).toBeDisabled();
  });

  test('another account marked can be saved', async () => {
    foot({ entry: GIVEN_BEFORE, given: GIVEN, chosenId: SAVINGS.id });

    expect(await button('Save changes')).toBeEnabled();
  });

  test('marking the given one again leaves nothing to save', async () => {
    foot({ entry: GIVEN_BEFORE, given: GIVEN, chosenId: CURRENT.id });

    expect(await button('Save changes')).toBeDisabled();
  });

  test('once the given account is gone from the profile, the one marked in its place can be saved as it stands', async () => {
    readAccounts.mockResolvedValue([SAVINGS]);

    foot({ entry: GIVEN_BEFORE, given: GIVEN });

    expect(await button('Save changes')).toBeEnabled();
  });

  test('a step done before with no account on record can be saved', async () => {
    foot({ entry: GIVEN_BEFORE, given: null });

    expect(await button('Save changes')).toBeEnabled();
  });

  test('with no account on record and none marked it can still be pressed: the step then says to choose', async () => {
    readAccounts.mockResolvedValue([{ ...SAVINGS, primary: false }, CURRENT]);

    foot({ entry: GIVEN_BEFORE, given: null });

    expect(await button('Save changes')).toBeEnabled();
  });

  test('a step still to do is sent as it stands, also with the account given once before', async () => {
    foot({ entry: TO_DO, given: GIVEN });

    expect(await button('Use this account')).toBeEnabled();
  });

  test('while the step is on its way it says so and cannot be pressed', async () => {
    foot({ isSending: true });

    expect(await button('Sending…')).toBeDisabled();
  });
});
