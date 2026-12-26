/** An invitation or a participation that is over, in words: what happened, and what can be done. */
import type { EndedInvitation } from './viewer-state';

export interface OutWords {
  title: string;
  /** What the person can do about it; null where nothing can be done. */
  whatNow: string | null;
}

const ASK_AGAIN = 'To take part after all, ask the auctioneer to invite you again.';

const OUT_IN_WORDS: Record<EndedInvitation, OutWords> = {
  // A revoke is final: the person can't join, accept or be invited again.
  REVOKED: { title: 'Your participation in this auction was revoked', whatNow: null },
  DECLINED: { title: 'You declined the invitation to this auction', whatNow: ASK_AGAIN },
  // By the time an invitation has expired, the auctioneer can send none for this auction.
  EXPIRED: {
    title: 'Your invitation to this auction has expired',
    whatNow: 'Invitations to this auction are no longer sent.',
  },
  CANCELLED: { title: 'Your invitation to this auction was cancelled', whatNow: ASK_AGAIN },
};

export function outInWords(why: EndedInvitation): OutWords {
  return OUT_IN_WORDS[why];
}

export interface OutExplained {
  text: string;
  /** The text is what the auctioneer wrote, as long as they wrote it. */
  isTheirWords: boolean;
}

/**
 * The line under the title: the auctioneer's reason where they gave one, said as theirs and not
 * as the page's own words, else what the person can do.
 */
export function outExplainedInWords(why: EndedInvitation, reason: string | null): OutExplained {
  if (reason) return { text: `The auctioneer’s reason: ${reason}`, isTheirWords: true };
  const { whatNow } = outInWords(why);
  return { text: whatNow ?? 'The auctioneer took you out of this auction.', isTheirWords: false };
}
