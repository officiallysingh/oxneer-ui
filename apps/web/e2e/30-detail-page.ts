/**
 * The participant's detail as a journey of track 30 finds it on the page: its address, the sheet,
 * a step's card, and the step's progress as the backend holds it.
 */
import { getParticipant, type ParticipantStepProgress } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import type { ApiSession } from './support/session';

/** Someone's record in an auction. */
interface Person {
  participantId: string;
}

export function peopleOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=people`;
}

/** The address that opens a participant's detail, on a step when one is named. */
export function addressOfDetail(auctionId: string, person: Person, stepId?: string): string {
  const step = stepId ? `&step=${stepId}` : '';
  return `${peopleOf(auctionId)}&participant=${person.participantId}${step}`;
}

export function detailOf(page: Page): Locator {
  return page.locator('[data-slot="participant-detail"]');
}

/** The card of one step in the open detail, by the step's name. */
export function stepOf(page: Page, name: string): Locator {
  return detailOf(page).getByRole('article', { name, exact: true });
}

/** The step's progress as the backend holds it, read as the auctioneer. */
export async function progressOf(
  session: ApiSession,
  auctionId: string,
  person: Person,
  stepId: string,
): Promise<ParticipantStepProgress> {
  const participant = await getParticipant(session.api, auctionId, person.participantId);
  const progress = participant.stepProgress?.find((step) => step.stepId === stepId);
  if (!progress) throw new Error('The participant has no such step.');
  return progress;
}
