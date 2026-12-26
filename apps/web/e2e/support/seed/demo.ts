/**
 * `npm run seed:demo`: people, a listing and an auction in each of the ten statuses to look at the
 * screens with, on the backend that runs now. Run again, it keeps what still works (a user who
 * signs in, an auction that is still in its status) and makes only what is missing: after a reset
 * of the database everything, the next day the auction that was live.
 *
 * The names and the passwords it made are kept in `.backend/seed/demo.json`, which git ignores.
 * No password is printed and none is fixed in this repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { isApiProblem, signOut } from '@oxneer/api';
import { BASE_URL } from '@oxneer/api/testing';
import { BACKEND_HOME } from '../backend-home';
import { type ApiSession, seededAdministratorSession, signedInSession, userOf } from '../session';
import { seedAuction, statusOfSeeded } from './auctions';
import {
  createSeed,
  oneOfEach,
  SEEDABLE_STATUSES,
  type SeedableStatus,
  type SeededAuction,
  type SeededListing,
  type SeededUser,
  type SeedNames,
  type SeedTimes,
} from './index';

const KEPT_FILE = path.join(BACKEND_HOME, 'seed', 'demo.json');

const DEMO_NAMES: SeedNames = { auctioneer: 'demo_auctioneer', participant: 'demo_bidder' };

/** Long enough to look at: the published auction starts in a week, the live one runs for 12 hours. */
const DEMO_TIMES: SeedTimes = { startsFarAheadMs: 7 * 24 * 60 * 60_000, staysLiveFor: 'PT12H' };

type AuctionsByStatus = Record<SeedableStatus, SeededAuction>;

type KeptUser = Omit<SeededUser, 'session'>;

interface Kept {
  auctioneer?: KeptUser;
  participants?: KeptUser[];
  listing?: SeededListing;
  auctions?: Partial<AuctionsByStatus>;
}

export interface DemoSeed {
  auctioneer: SeededUser;
  participants: [SeededUser, SeededUser];
  listing: SeededListing;
  auctions: AuctionsByStatus;
}

function readKept(): Kept {
  if (!fs.existsSync(KEPT_FILE)) return {};
  return JSON.parse(fs.readFileSync(KEPT_FILE, 'utf8')) as Kept;
}

function keep({ auctioneer, participants, listing, auctions }: DemoSeed): void {
  const withoutSession = ({ username, emailId, password }: SeededUser): KeptUser => ({
    username,
    emailId,
    password,
  });
  const kept: Kept = {
    auctioneer: withoutSession(auctioneer),
    participants: participants.map(withoutSession),
    listing,
    auctions,
  };
  fs.mkdirSync(path.dirname(KEPT_FILE), { recursive: true });
  fs.writeFileSync(KEPT_FILE, `${JSON.stringify(kept, null, 2)}\n`);
}

/** The kept user signed in, or nothing when the backend no longer takes the name and password. */
async function stillSignsIn(user: KeptUser | undefined): Promise<SeededUser | undefined> {
  if (!user) return undefined;
  try {
    const session = await signedInSession({ username: user.username, password: user.password });
    return { ...user, session };
  } catch (problem) {
    if (isApiProblem(problem) && problem.status === 401) return undefined;
    throw problem;
  }
}

async function bothStillSignIn(
  users: KeptUser[] | undefined,
): Promise<[SeededUser, SeededUser] | undefined> {
  const [first, second] = await Promise.all([stillSignsIn(users?.[0]), stillSignsIn(users?.[1])]);
  return first && second ? [first, second] : undefined;
}

async function stillThere(
  seededAdministrator: ApiSession,
  listing: SeededListing | undefined,
): Promise<SeededListing | undefined> {
  if (!listing) return undefined;
  try {
    await seededAdministrator.api.GET('/api/v1/listings/{id}', {
      params: { path: { id: listing.id } },
    });
    return listing;
  } catch (problem) {
    if (isApiProblem(problem) && problem.status === 404) return undefined;
    throw problem;
  }
}

/** The kept auctions that are still in the status they were made for. */
async function stillInTheirStatus(
  auctioneer: ApiSession,
  auctions: Partial<AuctionsByStatus> = {},
): Promise<Partial<AuctionsByStatus>> {
  const still: Partial<AuctionsByStatus> = {};
  for (const status of SEEDABLE_STATUSES) {
    const auction = auctions[status];
    if (auction && (await statusOfSeeded(auctioneer, auction.id)) === status)
      still[status] = auction;
  }
  return still;
}

async function signedInAsSeededAdministrator(): Promise<ApiSession> {
  try {
    return await seededAdministratorSession();
  } catch (problem) {
    // The status is 0 when no answer came at all.
    if (isApiProblem(problem) && problem.status !== 0) throw problem;
    throw new Error(
      `The backend does not answer at ${BASE_URL}. Start it with "npm run backend -- start".`,
      { cause: problem },
    );
  }
}

/** `report` is told each line of what was made or kept; the script prints them. */
export async function seedDemo(report: (line: string) => void): Promise<DemoSeed> {
  const seededAdministrator = await signedInAsSeededAdministrator();
  const seed = createSeed(seededAdministrator, DEMO_NAMES);
  const kept = readKept();

  const keptAuctioneer = await stillSignsIn(kept.auctioneer);
  const keptParticipants = await bothStillSignIn(kept.participants);
  const keptListing = await stillThere(seededAdministrator, kept.listing);

  const auctioneer = keptAuctioneer ?? (await seed.auctioneer());
  const participants = keptParticipants ?? (await seed.participants());
  const listing = keptListing ?? (await seed.listing('Demo phone'));

  const keptAuctions = await stillInTheirStatus(auctioneer.session, kept.auctions);
  const cast = { seededAdministrator, auctioneer, participants };
  const auctions = await oneOfEach(
    async (status) => keptAuctions[status] ?? (await seedAuction(cast, status, DEMO_TIMES)),
  );

  const demo: DemoSeed = { auctioneer, participants, listing, auctions };
  keep(demo);

  const made = (wasKept: unknown) => (wasKept ? 'kept' : 'new');
  const { roles } = await userOf(demo.auctioneer.session);
  report(
    `Auctioneer   ${demo.auctioneer.username} (${made(keptAuctioneer)}; roles: ${(roles ?? []).join(', ')})`,
  );
  for (const participant of demo.participants) {
    report(`Participant  ${participant.username} (${made(keptParticipants)})`);
  }
  report(`Listing      ${demo.listing.name} (${made(keptListing)})`);
  for (const status of SEEDABLE_STATUSES) {
    report(
      `Auction      ${status.padEnd(11)} ${auctions[status].title} (${made(keptAuctions[status])})`,
    );
  }
  report(`Each user signed in just now. Their passwords are in ${KEPT_FILE}`);

  // The sessions were only needed to make and to check; the demo users do not stay signed in.
  // The administrator does: the journeys that run now work with that same session.
  const sessions = [demo.auctioneer.session, ...demo.participants.map((user) => user.session)];
  await Promise.all(sessions.map((session) => signOut(session.api)));
  return demo;
}
