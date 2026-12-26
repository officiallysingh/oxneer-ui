/**
 * The links of the backend's emails. Each is `<this site>/<Base64 of a path>`: the path says
 * where the person is taken. Only the paths the backend writes are followed, and each is built
 * again from its parts, so a link somebody made up leads nowhere else.
 */
import { ROUTES } from '@/lib/routes';

export type EmailLink =
  /** The auction's page: every auction email to a participant. */
  | { kind: 'AUCTION'; auctionId: string }
  /** Accept the invitation to a private auction, with the code of the email. */
  | { kind: 'ACCEPT_INVITATION'; auctionId: string; code: string }
  /** Decline it, which needs no sign-in: the email's address and code say who declines. */
  | { kind: 'DECLINE_INVITATION'; auctionId: string; emailId: string; code: string }
  /** The auction's administration view, opened on a participant's step where the email names one. */
  | {
      kind: 'AUCTION_ADMIN';
      auctionId: string;
      participantId: string | null;
      stepId: string | null;
    }
  /** Cut off, mistyped, or not a link of an email at all. */
  | { kind: 'DAMAGED' };

const DAMAGED: EmailLink = { kind: 'DAMAGED' };

/** An id or a code as the backend writes one: letters and digits, nothing a path could break on. */
const PART = '[A-Za-z0-9_-]+';
/** An email address inside a path: anything but a slash around one `@`. */
const EMAIL = '[^/@\\s]+@[^/@\\s]+';

const AUCTION = new RegExp(`^/auctions/(${PART})$`);
const ACCEPT = new RegExp(`^/auctions/invitations/(${PART})/(${PART})/accept$`);
const DECLINE = new RegExp(`^/auctions/invitations/(${PART})/(${EMAIL})/(${PART})/decline$`);
const AUCTION_ADMIN = new RegExp(`^/admin/auctions/(${PART})/view$`);
const ONE_PART = new RegExp(`^${PART}$`);

/**
 * The text a Base64 segment stands for, or null when it is none. Standard Base64 holds `/`, so
 * the segment arrives as several parts of the address; a mail program may have written `=` or
 * `+` as `%3D` or `%2B`, or left the padding out.
 */
function textOfBase64(segments: readonly string[]): string | null {
  try {
    // `atob` reads Base64 whose padding was cut off; the alphabet for addresses it does not.
    const written = decodeURIComponent(segments.join('/'))
      .replaceAll('-', '+')
      .replaceAll('_', '/');
    const bytes = atob(written);
    // The bytes are UTF-8: read them as such, and refuse what is not.
    const escaped = Array.from(
      bytes,
      (byte) => `%${byte.charCodeAt(0).toString(16).padStart(2, '0')}`,
    );
    return decodeURIComponent(escaped.join(''));
  } catch {
    return null;
  }
}

/** The query's value when it is one id, else null: nothing else is carried into an address. */
function idIn(query: URLSearchParams, name: string): string | null {
  const value = query.get(name);
  return value !== null && ONE_PART.test(value) ? value : null;
}

/** What the segments of the address after this site's name stand for. */
export function emailLinkOf(segments: readonly string[]): EmailLink {
  const text = textOfBase64(segments);
  if (text === null) return DAMAGED;

  const queryAt = text.indexOf('?');
  const path = queryAt === -1 ? text : text.slice(0, queryAt);
  const query = new URLSearchParams(queryAt === -1 ? '' : text.slice(queryAt + 1));

  const admin = AUCTION_ADMIN.exec(path);
  if (admin?.[1]) {
    return {
      kind: 'AUCTION_ADMIN',
      auctionId: admin[1],
      participantId: idIn(query, 'participant'),
      stepId: idIn(query, 'step'),
    };
  }
  // The participant's links carry no query: one that does is not the backend's.
  if (queryAt !== -1) return DAMAGED;

  const accept = ACCEPT.exec(path);
  if (accept?.[1] && accept[2]) {
    return { kind: 'ACCEPT_INVITATION', auctionId: accept[1], code: accept[2] };
  }
  const decline = DECLINE.exec(path);
  if (decline?.[1] && decline[2] && decline[3]) {
    return {
      kind: 'DECLINE_INVITATION',
      auctionId: decline[1],
      emailId: decline[2],
      code: decline[3],
    };
  }
  const auction = AUCTION.exec(path);
  if (auction?.[1]) return { kind: 'AUCTION', auctionId: auction[1] };

  return DAMAGED;
}

/** The query parameter of the auction page that carries the code of an invitation email. */
export const INVITATION_CODE_PARAM = 'invitation';

/** A link that leads to a page of this app, for someone who is signed in. */
export type LinkToAPage = Extract<
  EmailLink,
  { kind: 'AUCTION' | 'ACCEPT_INVITATION' | 'AUCTION_ADMIN' }
>;

/** The page such a link leads to. */
export function pageOf(link: LinkToAPage): string {
  switch (link.kind) {
    case 'AUCTION':
      return `/auctions/${link.auctionId}`;
    case 'ACCEPT_INVITATION':
      return `/auctions/${link.auctionId}?${INVITATION_CODE_PARAM}=${link.code}`;
    case 'AUCTION_ADMIN':
      return `${ROUTES.admin}/auctions/${link.auctionId}/view${adminQueryOf(link)}`;
  }
}

/** The participant and the step the view opens on, as the backend names them in its links. */
function adminQueryOf(link: Extract<EmailLink, { kind: 'AUCTION_ADMIN' }>): string {
  const query = new URLSearchParams();
  if (link.participantId) query.set('participant', link.participantId);
  if (link.stepId) query.set('step', link.stepId);
  const text = query.toString();
  return text ? `?${text}` : '';
}
