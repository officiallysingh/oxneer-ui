/** What the component tests of the auction screens share: the page around, and an auction. */
import {
  problemOfAnswer,
  type Auction,
  type AuctionPolicyInput,
  type AuctionSetupSummary,
  type AuctionStatusName,
  type Evaluation,
  type WorkflowStepInput,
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

/** A line that names what was asked about: its kind, then its values as they were sent. */
function lineOfItsValues(asked: { type?: unknown }): string {
  // The values alone: the kind is said before them, and a name is the screen's own label.
  const values = Object.fromEntries(
    Object.entries(asked).filter(([key]) => key !== 'type' && key !== 'name'),
  );
  return `Platform: ${String(asked.type)} ${JSON.stringify(values)}`;
}

/**
 * What the preview of a policy answers here: a line that names the policy it was asked about,
 * so that a test reads from the screen which values were described. A policy is answered under
 * its kind; a price progression under its name, with each of its rules under that rule's name,
 * as the backend does.
 */
export async function describedByItsValues(
  _api: unknown,
  _auctionId: string,
  policy: AuctionPolicyInput,
): Promise<Record<string, Evaluation>> {
  const description = 'In the platform’s own words.';
  const rules = (policy as { policies?: { type?: unknown; name?: string | null }[] }).policies;
  if (!rules) return { [String(policy.type)]: { result: lineOfItsValues(policy), description } };

  const answer: Record<string, Evaluation> = {
    [policy.name ?? String(policy.type)]: { result: null, description: 'The rules in turn.' },
  };
  for (const rule of rules) {
    answer[rule.name ?? String(rule.type)] = { result: lineOfItsValues(rule), description };
  }
  return answer;
}

/** What the preview of a step answers here: a line that names the step it was asked about. */
export async function stepDescribedByItsValues(
  _api: unknown,
  _auctionId: string,
  step: WorkflowStepInput,
): Promise<Evaluation> {
  return {
    result: lineOfItsValues(step),
    description: 'In the platform’s own words.',
    details: { deadlineDescription: step.deadline ? `Due ${step.deadline}` : 'Due by the start' },
  };
}

/** The line the summary gives a saved rule or step here: it names the id, so a test reads whose line it is. */
export const savedLineOf = (id: string): string => `The platform’s line of ${id}`;

interface SavedThing {
  id?: string | null;
  policies?: SavedThing[] | null;
}

function idsOf(things: readonly SavedThing[] | null | undefined): string[] {
  return (things ?? []).flatMap((thing) => [
    ...(thing.id ? [thing.id] : []),
    ...idsOf(thing.policies),
  ]);
}

/**
 * The setup summary as it is answered here: a sentence for every rule and step the auction has
 * saved, a price rule inside its progression included, each under its id as the backend gives it.
 */
export function summaryOf(auction: Auction): AuctionSetupSummary {
  const saved = auction as { policies?: SavedThing[]; workflow?: SavedThing[] };
  const ids = [...idsOf(saved.policies), ...idsOf(saved.workflow)];
  return {
    steps: {
      OFFER_RULES: { points: ids.map((id) => ({ kind: 'POLICY', id, text: savedLineOf(id) })) },
    },
  } as AuctionSetupSummary;
}
