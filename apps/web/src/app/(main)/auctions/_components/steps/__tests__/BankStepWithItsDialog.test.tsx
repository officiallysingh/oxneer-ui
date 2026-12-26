/**
 * The bank step with the real dialog that adds an account. The dialog is drawn in a portal, and
 * React passes its events on to the component that rendered it: a dialog inside the step's form
 * would send the step whenever the dialog's own form is sent.
 */
import type { ReactNode } from 'react';
import { listBanks, listOwnBankAccounts } from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';

import {
  BANKS,
  CURRENT,
  prepareJsdomForMenus,
  SAVINGS,
} from '@/components/common/bank/testing/bank-testing';
import type { ChecklistStep } from '../../../_lib/step-checklist';
import { BankStep } from '../BankStep';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  listOwnBankAccounts: jest.fn(),
  listBanks: jest.fn(),
  addOwnBankAccount: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const onChoose = jest.fn();
const onSubmit = jest.fn();

const entry = {
  step: { id: 'step-bank', name: 'Refund account' },
  kind: 'BANK_DETAIL_FORM_STEP',
  state: 'PENDING',
  work: { how: 'COMPLETE' },
} as unknown as ChecklistStep;

beforeAll(prepareJsdomForMenus);

test('saving the new account in the dialog does not send the step', async () => {
  jest.mocked(listOwnBankAccounts).mockResolvedValue([CURRENT, SAVINGS]);
  jest.mocked(listBanks).mockResolvedValue(BANKS);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  );
  render(
    <BankStep
      entry={entry}
      given={null}
      chosenId={CURRENT.id}
      onChoose={onChoose}
      onSubmit={onSubmit}
      isSending={false}
    />,
    { wrapper },
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Add another account' }));
  const inner = document.getElementById('bank-account-form') as HTMLFormElement;
  expect(inner).not.toBeNull();
  // The dialog's form is no DOM child of the step's form.
  expect(inner.closest('[data-slot="bank-step-form"]')).toBeNull();

  fireEvent.submit(inner);

  expect(onSubmit).not.toHaveBeenCalled();
});
