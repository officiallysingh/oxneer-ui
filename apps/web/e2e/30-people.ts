/**
 * The people of an auction for track 30's journeys, made through the API: an auction whose
 * participants stand in every state the participants list shows, with enough of them for a
 * second page. It is made once for a worker; the tests that use it only read. A test that takes
 * people out of an auction makes its own (`auctionToTakePeopleOutOf`).
 */
import {
  addStep,
  listAuctionSteps,
  listParticipants,
  nameOf,
  publishAuction,
  type WorkflowStepInput,
} from '@oxneer/api';

import type { Seed, SeededAuction, SeededUser } from './support/seed';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

export const DEPOSIT = 'Earnest money deposit';
export const DEPOSIT_REFERENCE = 'UTR 402911837465';

export interface AuctionWithPeople {
  auction: SeededAuction;
  auctioneer: SeededUser;
  termsStepId: string;
  depositStepId: string;
  /** Accepted the terms and reported the deposit: it waits for the auctioneer. */
  reported: SeededUser;
  /** Accepted the terms, the deposit is still theirs to pay. */
  termsOnly: SeededUser;
  /** Accepted the terms, and the auctioneer confirmed their deposit: may make offers. */
  confirmed: SeededUser;
  /** Joined and did nothing more. `confirmed` is not among them. */
  joinedOnly: SeededUser[];
  /** Everyone who joined. */
  total: number;
}

/** A deposit paid outside the platform: the participant reports it, the auctioneer confirms it. */
export const DEPOSIT_STEP: WorkflowStepInput = {
  type: 'PRE_AUCTION_PAYMENT_STEP',
  name: DEPOSIT,
  mandatory: true,
  mode: 'OFFLINE',
  heads: [
    {
      name: 'EMD',
      description: 'Earnest money deposit',
      value: 5,
      type: 'DEPOSIT',
      basis: 'PERCENTAGE_OF_PRICE',
      refundTerms: {
        noAward: 'REFUNDABLE',
        settlement: 'REFUNDABLE',
        unfulfilment: 'NON_REFUNDABLE',
      },
    },
  ],
};

/** Joins a public auction: the participant's steps open, none is done. */
export async function joinAuction(participant: ApiSession, auctionId: string): Promise<void> {
  const { error } = await participant.api.POST('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (error) throw new Error(`Joining ${auctionId} was refused: ${JSON.stringify(error)}`);
}

/** Accepts the terms, the one step every seeded auction has before it starts. */
export async function acceptTerms(
  participant: ApiSession,
  auctionId: string,
  termsStepId: string,
): Promise<void> {
  const { error } = await participant.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path: { id: auctionId } },
    body: { id: termsStepId, type: 'TNC_FORM_STEP' },
  });
  if (error) throw new Error(`Accepting the terms was refused: ${JSON.stringify(error)}`);
}

/** Reports the deposit as paid outside the platform: it then waits for the auctioneer. */
export async function reportDeposit(
  participant: ApiSession,
  auctionId: string,
  depositStepId: string,
): Promise<void> {
  const { error } = await participant.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path: { id: auctionId } },
    body: {
      id: depositStepId,
      type: 'PRE_AUCTION_PAYMENT_STEP',
      reference: DEPOSIT_REFERENCE,
      paidAt: new Date(Date.now() - 60_000).toISOString(),
      receiptBlobIds: [],
    },
  });
  if (error) throw new Error(`Reporting the deposit was refused: ${JSON.stringify(error)}`);
}

async function confirmDeposit(
  auctioneer: ApiSession,
  auctionId: string,
  participant: SeededUser,
  depositStepId: string,
): Promise<void> {
  const found = await listParticipants(auctioneer.api, auctionId, {
    phrases: [participant.username],
  });
  const participantId = found.content[0]?.id;
  if (!participantId) throw new Error(`${participant.username} is not among the participants.`);

  const { error } = await auctioneer.api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/confirm',
    { params: { path: { id: auctionId, participantId, stepId: depositStepId } } },
  );
  if (error) throw new Error(`Confirming the deposit was refused: ${JSON.stringify(error)}`);
}

/** A name takes letters only. Fifteen of them, with the two of the seed, make a second page. */
const CROWD_NAMES = [
  'Aarav',
  'Diya',
  'Farhan',
  'Gauri',
  'Harsh',
  'Isha',
  'Jatin',
  'Kavya',
  'Lokesh',
  'Meera',
  'Nikhil',
  'Ojas',
  'Pooja',
  'Rohan',
  'Sneha',
];

function crowdMember(firstName: string): Promise<SeededUser> {
  return seedParticipant({ namePrefix: 'e2e_crowd', firstName, lastName: 'Member' });
}

async function makeAuctionWithPeople(seed: Seed): Promise<AuctionWithPeople> {
  const [auctioneer, [reported, termsOnly], crowd, auction] = await Promise.all([
    seed.auctioneer(),
    seed.participants(),
    Promise.all(CROWD_NAMES.map(crowdMember)),
    seed.auction('SCHEDULED'),
  ]);
  const [confirmed, ...joinedOnly] = crowd;
  if (!confirmed) throw new Error('The crowd is empty.');
  const { api } = auctioneer.session;

  await addStep(api, auction.id, DEPOSIT_STEP);
  await publishAuction(api, auction.id, { type: 'AT_START' });

  const steps = await listAuctionSteps(api, auction.id);
  const idOf = (type: string) => steps.find((step) => nameOf(step.type) === type)?.id;
  const termsStepId = idOf('TNC_FORM_STEP');
  const depositStepId = idOf('PRE_AUCTION_PAYMENT_STEP');
  if (!termsStepId || !depositStepId) throw new Error('The auction lacks one of its two steps.');

  const everyone = [reported, termsOnly, ...crowd];
  await Promise.all(everyone.map((person) => joinAuction(person.session, auction.id)));
  await Promise.all(
    [reported, termsOnly, confirmed].map((person) =>
      acceptTerms(person.session, auction.id, termsStepId),
    ),
  );
  await reportDeposit(reported.session, auction.id, depositStepId);
  await reportDeposit(confirmed.session, auction.id, depositStepId);
  await confirmDeposit(auctioneer.session, auction.id, confirmed, depositStepId);

  return {
    auction: { ...auction, status: 'PUBLISHED' },
    auctioneer,
    termsStepId,
    depositStepId,
    reported,
    termsOnly,
    confirmed,
    joinedOnly,
    total: everyone.length,
  };
}

let made: Promise<AuctionWithPeople> | undefined;

/** The auction with its people, made on first use and once for this worker. */
export function auctionWithPeople(seed: Seed): Promise<AuctionWithPeople> {
  made ??= makeAuctionWithPeople(seed);
  return made;
}

export interface AuctionToTakePeopleOutOf {
  /** PUBLISHED, public, with the terms and a deposit before it starts in an hour. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  /** Accepted the terms and reported the deposit: money of theirs is on the auction's record. */
  paid: SeededUser;
  /** Accepted the terms, paid nothing. */
  worked: SeededUser;
  /** Joined and did nothing more. */
  joined: SeededUser;
}

function personToTakeOut(firstName: string): Promise<SeededUser> {
  return seedParticipant({ namePrefix: 'e2e_takenout', firstName, lastName: 'Person' });
}

/**
 * A new auction with three people of its own, for a test that revokes or removes them: nothing
 * of it is shared with another test.
 */
export async function auctionToTakePeopleOutOf(seed: Seed): Promise<AuctionToTakePeopleOutOf> {
  const [auctioneer, auction, paid, worked, joined] = await Promise.all([
    seed.auctioneer(),
    seed.auction('SCHEDULED'),
    personToTakeOut('Parul'),
    personToTakeOut('Wasim'),
    personToTakeOut('Jaya'),
  ]);
  const { api } = auctioneer.session;
  await addStep(api, auction.id, DEPOSIT_STEP);
  await publishAuction(api, auction.id, { type: 'AT_START' });

  const steps = await listAuctionSteps(api, auction.id);
  const idOf = (type: string) => steps.find((step) => nameOf(step.type) === type)?.id;
  const termsStepId = idOf('TNC_FORM_STEP');
  const depositStepId = idOf('PRE_AUCTION_PAYMENT_STEP');
  if (!termsStepId || !depositStepId) throw new Error('The auction lacks one of its two steps.');

  await Promise.all(
    [paid, worked, joined].map((person) => joinAuction(person.session, auction.id)),
  );
  await Promise.all(
    [paid, worked].map((person) => acceptTerms(person.session, auction.id, termsStepId)),
  );
  await reportDeposit(paid.session, auction.id, depositStepId);

  return { auction: { ...auction, status: 'PUBLISHED' }, auctioneer, paid, worked, joined };
}
