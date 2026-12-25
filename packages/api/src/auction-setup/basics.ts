/**
 * What the Basics screen holds of an auction: its title and texts, direction and access, the
 * settings, the tags, the unit, and (sent whole) how offers are made.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';

/** A new auction: its texts, direction and access, settings, sub-categories, tags and unit. */
export type AuctionCreation = Schemas['AuctionCreationRQ'];

/**
 * What participants make offers on, as an auction reads it back: one listing, or several offered
 * for together. The backend gives it its `id`. A multi unit is not built (a request for one is a
 * violation of `unitOffered`).
 */
export type AuctionUnit = Schemas['SingleUnit'] | Schemas['Bundle'];

/**
 * The unit as it is sent, whole, on create and on update. It carries no `id`: the backend
 * ignores one. Its `type` is chosen at the create; an update with another answers 409
 * `unit-update-type-mismatch`.
 */
export type AuctionUnitInput = Schemas['SingleUnitInput'] | Schemas['BundleInput'];

/**
 * Creates the auction as a draft. The answer carries its id and its first version. A title or a
 * reference another auction has is refused with `conflict`, each in a sentence of its own.
 */
export async function createAuction(api: Api, auction: AuctionCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions', { body: auction });
  return written(answer);
}

type SentChange = Schemas['AuctionUpdationRQ'];
type SentSettings = NonNullable<SentChange['settings']>;

/**
 * The settings that change. `startEmailLead: null` turns the email about the start off; left
 * out, it stays as it is. The backend's document types it as a text only (BF-20-06).
 */
export type AuctionSettingsChange = Omit<SentSettings, 'startEmailLead'> & {
  startEmailLead?: string | null;
};

/** What changes of an auction: only what is sent. A list (tags, sub-categories) is sent whole. */
export type AuctionChange = Omit<SentChange, 'settings'> & { settings?: AuctionSettingsChange };

/**
 * Changes an auction that is still being set up. `ifMatch` is the version the screen was filled
 * from: a setup changed since is refused (`resource-changed`), and so is the change of an auction
 * that is published (`auction-setup-frozen`). The answer carries the version the next change sends.
 */
export async function updateAuction(
  api: Api,
  auctionId: string,
  change: AuctionChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/auctions/{id}', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: change as SentChange,
  });
  return written(answer);
}
