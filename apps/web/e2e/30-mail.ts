/**
 * The links of the auctioneers' emails, for track 30's journeys. A mail's link is
 * `<frontend>/<Base64 of the path>` (guide, "Links in emails"); the route that decodes it is
 * track 40's (T40-06), so a journey decodes the segment itself and opens the path the backend
 * wrote.
 */
import { ROUTES } from '@/lib/routes';
import type { Inbox, Mail } from './support/mail';

/** The administration path a mail's link leads to, decoded as the app's own route would. */
export function adminPathIn(mail: Mail): string | null {
  for (const link of mail.links) {
    const segment = decodeURIComponent(new URL(link).pathname.slice(1));
    const path = Buffer.from(segment, 'base64').toString('utf8');
    if (path.startsWith(`${ROUTES.admin}/auctions/`)) return path;
  }
  return null;
}

/** How many mails with the subject are read before the search gives up. */
const MOST_MAILS_READ = 10;

/**
 * The path of the next mail with this subject that names this participant. The worker's
 * auctioneer is named on every auction of the worker, so a mail of another one may come first.
 */
export async function pathMailedFor(
  inbox: Inbox,
  subjectHas: string,
  participantId: string,
): Promise<string> {
  for (let read = 0; read < MOST_MAILS_READ; read += 1) {
    const path = adminPathIn(await inbox.next(subjectHas));
    if (path?.includes(participantId)) return path;
  }
  throw new Error(`No mail "${subjectHas}" names the participant ${participantId}.`);
}
