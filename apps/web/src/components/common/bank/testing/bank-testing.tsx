/** What the tests of the bank accounts share: the people's accounts, the banks, the page around. */
import { problemOfAnswer, type Bank, type BankAccount } from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';

import { createQueryClient } from '@/lib/query-client';

export const HDFC: Bank = { id: 'bank-hdfc', name: 'HDFC Bank', ifscPrefix: 'HDFC' };
export const ICICI: Bank = { id: 'bank-icici', name: 'ICICI Bank', ifscPrefix: 'ICIC' };
export const BANKS = [HDFC, ICICI];

export const SAVINGS: BankAccount = {
  id: 'account-savings',
  bank: HDFC,
  ifscCode: 'HDFC0001234',
  accountNo: '501002003004',
  cancelCheckUrl: '/api/v1/users/me/bank-details/account-savings/cancel-check?v=1',
  primary: true,
};
export const CURRENT: BankAccount = {
  id: 'account-current',
  bank: ICICI,
  ifscCode: 'ICIC0000733',
  accountNo: '601002007788',
  cancelCheckUrl: '/api/v1/users/me/bank-details/account-current/cancel-check?v=1',
  primary: false,
};

export const CHEQUE_DATA_URL = 'data:image/jpeg;base64,AAAA';

export function chequePhoto(name = 'cheque.png'): File {
  return new File(['a photo'], name, { type: 'image/png' });
}

export function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
}

export function newQueryClient(): QueryClient {
  return createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    accessDenied: jest.fn(),
    passwordChangeRequired: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
}

export function renderOnPage(client: QueryClient, content: ReactElement) {
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{content}</TooltipProvider>
    </QueryClientProvider>,
  );
}

/** Radix's menu and select ask the browser for things jsdom does not have. */
export function prepareJsdomForMenus(): void {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
