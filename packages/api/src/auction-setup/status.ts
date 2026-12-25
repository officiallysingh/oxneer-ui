/**
 * What takes an auction out of its setup or ends it: publish, cancel, delete. And the setup
 * summary, which says whether the auction can be published and whether publishing has a
 * question to ask.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/** What the five setup screens hold, what is missing on each, and whether it can be published. */
export type AuctionSetupSummary = Schemas['AuctionSetupSummary'];
export type SetupStepSummary = Schemas['SetupStepSummary'];
/** Something missing (it blocks publishing) or a warning (it does not), in the platform's words. */
export type SetupFinding = Schemas['SetupFinding'];

/** Until when people can enter the auction: the auctioneer's answer at publishing. */
export type EntryClose = Schemas['EntryCloseRQ'];
export type EntryCloseTypeName = EntryClose['type'];

/**
 * The setup summary of an auction. With `withEvaluations` each rule and step comes with its full
 * description instead of its one line. Read it again after every change of the setup: what is
 * missing, and whether publishing asks for the entry close, follow from the rules.
 */
export async function getSetupSummary(
  api: Api,
  auctionId: string,
  { withEvaluations = false }: { withEvaluations?: boolean } = {},
): Promise<AuctionSetupSummary> {
  const answer = await api.GET('/api/v1/auctions/{id}/setup-summary', {
    params: {
      path: { id: auctionId },
      header: withEvaluations ? { 'x-expand': true } : undefined,
    },
  });
  return dataOf(answer);
}

/**
 * Publishes an auction whose setup is complete. `entryClose` is sent only where the setup
 * summary says `entryCloseRequired`: without it the publishing is refused there
 * (`auction-publish-needs-entry-close`), and with it everywhere else
 * (`entry-close-not-for-mechanism`, `entry-close-not-with-step-deadline`). From then on the
 * setup is frozen, and the auction's listings can never be changed again.
 */
export async function publishAuction(
  api: Api,
  auctionId: string,
  entryClose?: EntryClose,
): Promise<Written> {
  const params = { path: { id: auctionId } };
  const answer = entryClose
    ? await api.POST('/api/v1/auctions/{id}/publish', { params, body: { entryClose } })
    : await api.POST('/api/v1/auctions/{id}/publish', { params });
  return written(answer);
}

/**
 * Cancels a published or a live auction for everyone, with a reason of 5 to 255 characters that
 * is kept with it. Any other status is refused (`auction-cancel-not-allowed`), a cancelled one
 * as `auction-already-cancelled`.
 */
export async function cancelAuction(api: Api, auctionId: string, reason: string): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/cancel', {
    params: { path: { id: auctionId } },
    body: { reason },
  });
}

/**
 * Deletes an auction that is still being set up, with its rules, steps and files. Once it is
 * published the setup is frozen and so is this (`auction-setup-frozen`).
 */
export async function deleteAuction(api: Api, auctionId: string): Promise<void> {
  await api.DELETE('/api/v1/auctions/{id}', { params: { path: { id: auctionId } } });
}
