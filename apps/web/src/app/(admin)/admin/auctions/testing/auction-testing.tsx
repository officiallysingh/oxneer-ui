/** What the component tests of the auction screens share: the page around, and an auction. */
import {
  problemOfAnswer,
  type Auction,
  type AuctionPolicyInput,
  type AuctionStatusName,
  type Evaluation,
} from '@oxneer/api';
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

/** The name of the block that shows the platform's words for what is being edited. */
export const PLATFORM_DESCRIPTION = 'The platform’s description';

/**
 * What the preview of a policy answers here: a line that names the policy it was asked about,
 * so that a test reads from the screen which values were described.
 */
export async function describedByItsValues(
  _api: unknown,
  _auctionId: string,
  policy: AuctionPolicyInput,
): Promise<Record<string, Evaluation>> {
  const type = String(policy.type);
  // The values alone: the kind is said before them, and a name is the screen's own label.
  const values = Object.fromEntries(
    Object.entries(policy).filter(([key]) => key !== 'type' && key !== 'name'),
  );
  return {
    [type]: {
      result: `Platform: ${type} ${JSON.stringify(values)}`,
      description: 'In the platform’s own words.',
    },
  };
}
