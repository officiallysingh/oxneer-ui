import { labelOf, nameOf, type Labelled } from '@oxneer/api';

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
