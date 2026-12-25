/** What the component tests of the auction screens share: the page around, and an auction. */
import { problemOfAnswer, type Auction, type AuctionStatusName } from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';

import { createQueryClient } from '@/lib/query-client';
import type { ProblemRoutes } from '@/lib/problem-routing';

/** What the app does about the problems it routes itself: here each is only noted. */
export function notedRoutes(): ProblemRoutes {
  return {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    accessDenied: jest.fn(),
    passwordChangeRequired: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
}

export function newQueryClient(routes: ProblemRoutes = notedRoutes()): QueryClient {
  return createQueryClient(() => routes);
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

/** An auction as a row of the list has it, in the status a test needs. */
export function auctionIn(status: AuctionStatusName, title = 'Vintage watch'): Auction {
  return {
    id: `auction-${status.toLowerCase()}`,
    title,
    status: { type: { [status]: status } },
  } as unknown as Auction;
}

/** A refusal as the backend writes it. */
export function refused(status: number, code: string, detail: string, violations: unknown[] = []) {
  return problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });
}
