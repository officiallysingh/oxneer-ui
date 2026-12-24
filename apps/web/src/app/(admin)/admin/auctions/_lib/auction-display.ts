import { labelOf, nameOf, type Auction, type Labelled } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';

/** What an admin may do to an auction in its current status. Mirrors the API:
 *  updates are allowed only before publishing (`SimpleAuctionVM.isUpdateAllowed`),
 *  delete only for a draft or scheduled auction, cancel only for a published one
 *  (AUCTION_CANCEL_NOT_ALLOWED otherwise). */
export interface AuctionPermittedActions {
  edit: boolean;
  schedule: boolean;
  publish: boolean;
  cancel: boolean;
  delete: boolean;
}

export function permittedActions(auction: Pick<Auction, 'status'>): AuctionPermittedActions {
  const status = statusNameOf(auction.status);
  const beforePublish = status === 'DRAFT' || status === 'SCHEDULED';
  return {
    edit: beforePublish,
    schedule: status === 'DRAFT',
    publish: status === 'SCHEDULED',
    cancel: status === 'PUBLISHED',
    delete: beforePublish,
  };
}

/**
 * The backend's label of an access and of a direction is a sentence ("Public - Any registered
 * user can view and participate"): right for a choice, too long for a tag in a row. The tag
 * shows one word, and the sentence is its tooltip.
 */
const SHORT_WORDS: Record<string, string> = {
  PUBLIC: 'Public',
  PRIVATE: 'Private',
  FORWARD: 'Forward',
  REVERSE: 'Reverse',
};

/** One word for an access or a direction; the backend's label for a value not known here. */
export function shortWordOf(value: Labelled<string>): string {
  return SHORT_WORDS[nameOf(value)] ?? labelOf(value);
}

export function auctionTitle(auction: { title?: string | null }): string {
  return auction.title?.trim() || 'Untitled auction';
}
