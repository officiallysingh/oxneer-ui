/** What the specs of track 40 share: auctions the seed has no recipe for, and the browse grid. */
import {
  addOwnBankAccount,
  addPolicy,
  addStep,
  changeOwnStep,
  changeStep,
  completeOwnStep,
  createAuction,
  filesOfAuction,
  filesOfListing,
  getAuction,
  getOwnStepForm,
  isKind,
  listBanks,
  listOwnBankAccounts,
  publishAuction,
  reschedule,
  setOfferRules,
  setSchedule,
  updateAuction,
  uploadFile,
  workflowFilesOfAuction,
  type AuctionChange,
  type BankAccount,
  type OfferRulesInput,
  type OwnStepRequest,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import { ONE_DOT_PNG } from './support/pictures';
import type { Seed, SeededAuction } from './support/seed';
import { statusOfSeeded } from './support/seed/auctions';
import type { ApiSession } from './support/session';

/** The bytes of a picture given as a `data:` address. */
function bytesOf(dataAddress: string): Buffer {
  return Buffer.from(dataAddress.slice(dataAddress.indexOf(',') + 1), 'base64');
}

/** The listing an auction of the seed offers: the one item of its unit. */
export async function listingIdOf(viewer: ApiSession, auctionId: string): Promise<string> {
  const { data } = await getAuction(viewer.api, auctionId, ['unit']);
  const item = (data.unit as { item?: { id?: string } } | null | undefined)?.item;
  if (!item?.id) throw new Error(`The auction ${auctionId} names no listing.`);
  return item.id;
}

export interface PublishedWith {
  /** The picture uploaded for the auction's listing, as bytes. Left out: a picture of one dot. */
  picture?: Buffer | false;
  /** What is changed of the seed's auction before it is published: a direction, a currency. */
  change?: AuctionChange;
}

/**
 * A published auction of the seed with what its recipe leaves out. A listing takes a picture and
 * an auction a change only until the auction is published, so both are done to a scheduled one.
 */
export async function publishedAuctionWith(
  seed: Seed,
  seededAdministrator: ApiSession,
  { picture, change }: PublishedWith,
): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');

  if (picture !== false) {
    const listingId = await listingIdOf(auctioneer, scheduled.id);
    const bytes = picture ?? bytesOf(ONE_DOT_PNG);
    await uploadFile(
      seededAdministrator.api,
      filesOfListing(listingId),
      new File([new Uint8Array(bytes)], 'front.png', { type: 'image/png' }),
    );
  }
  if (change) {
    const { etag } = await getAuction(auctioneer.api, scheduled.id, []);
    await updateAuction(auctioneer.api, scheduled.id, change, etag);
  }

  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** A PDF of one empty page: the backend reads a file's kind from its content, not from its name. */
const ONE_PAGE_PDF =
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n';

const pngNamed = (name: string) =>
  new File([new Uint8Array(bytesOf(ONE_DOT_PNG))], name, { type: 'image/png' });
const pdfNamed = (name: string) => new File([ONE_PAGE_PDF], name, { type: 'application/pdf' });

/** The names of the files `publishedAuctionWithFiles` gives an auction. */
export const SEEDED_FILES = {
  listingPicture: 'front.png',
  listingDocument: 'manual.pdf',
  auctionPicture: 'hall.png',
  auctionDocument: 'catalogue.pdf',
  pictureKeptAsDocument: 'certificate.png',
  termsDocument: 'terms.pdf',
} as const;

/**
 * A published auction with files of every kind a participant reads: a picture and a document of
 * its listing, a picture and a document of its own, a picture the auctioneer keeps as a
 * document, and the document of its terms step. Files are added until the auction is published.
 */
export async function publishedAuctionWithFiles(
  seed: Seed,
  seededAdministrator: ApiSession,
): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const listingFiles = filesOfListing(await listingIdOf(auctioneer, scheduled.id));
  const auctionFiles = filesOfAuction(scheduled.id);

  // One after another: of two uploads to one place at the same moment the backend can refuse one.
  await uploadFile(seededAdministrator.api, listingFiles, pngNamed(SEEDED_FILES.listingPicture));
  await uploadFile(seededAdministrator.api, listingFiles, pdfNamed(SEEDED_FILES.listingDocument));
  await uploadFile(auctioneer.api, auctionFiles, pngNamed(SEEDED_FILES.auctionPicture));
  await uploadFile(auctioneer.api, auctionFiles, pdfNamed(SEEDED_FILES.auctionDocument));
  await uploadFile(auctioneer.api, auctionFiles, pngNamed(SEEDED_FILES.pictureKeptAsDocument), {
    asDocument: true,
  });
  await giveTermsDocument(auctioneer, scheduled.id);

  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** The seed's terms step keeps its text and takes a document beside it. */
async function giveTermsDocument(auctioneer: ApiSession, auctionId: string): Promise<void> {
  await giveTerms(auctioneer, auctionId, { text: SEEDED_TERMS, asDocument: true });
}

/** The words of the seed's terms step. */
export const SEEDED_TERMS = 'Offer only what you will pay.';

/** How an auction's terms are given: written, as a document (`terms.pdf`), or both. */
export interface TermsGiven {
  text?: string;
  asDocument?: boolean;
}

/** The auctioneer gives the seed's terms step other terms. Only until the auction is published. */
async function giveTerms(
  auctioneer: ApiSession,
  auctionId: string,
  { text, asDocument = false }: TermsGiven,
): Promise<void> {
  const uploaded = asDocument
    ? await uploadFile(
        auctioneer.api,
        workflowFilesOfAuction(auctionId),
        pdfNamed(SEEDED_FILES.termsDocument),
      )
    : null;
  // Read after the upload: a file added to the auction is a change of the auction.
  const { data: auction, etag } = await getAuction(auctioneer.api, auctionId, ['workflow']);
  const terms = auction.workflow?.[0];
  if (!terms?.id) throw new Error(`The auction ${auctionId} has no terms step.`);

  await changeStep(
    auctioneer.api,
    auctionId,
    terms.id,
    {
      type: 'TNC_FORM_STEP',
      name: terms.name,
      mandatory: true,
      phase: 'PRE_AUCTION',
      ...(text === undefined ? {} : { tncText: text }),
      ...(uploaded?.id ? { tncBlobId: uploaded.id } : {}),
    },
    etag,
  );
}

/** A published auction whose one step is the terms, given as the test says. */
export async function publishedAuctionWithTerms(
  seed: Seed,
  terms: TermsGiven,
): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  await giveTerms(auctioneer, scheduled.id, terms);
  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** The bytes of the document `terms.pdf`, to hold a download against. */
export const TERMS_DOCUMENT_TEXT = ONE_PAGE_PDF;

/** A clock that ends at its first acceptance: from the opening price down 100 every ten seconds. */
export const FALLING_CLOCK: OfferRulesInput = {
  protocol: {
    mechanism: 'CLOCKED',
    format: 'FIRST_ACCEPTANCE',
    onThreshold: 'HOLD',
    participantVisibility: 'HIDDEN',
    offerVisibility: 'RANK',
  },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Clock',
    policies: [
      {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 1',
        order: 1,
        windowDuration: 'PT0S',
        basis: 'AMOUNT_BASED',
        value: 100,
        duration: 'PT10S',
        thresholdPrice: 9000,
      },
    ],
  },
};

/** Sealed offers, opened together at the close. */
export const SEALED_OFFERS: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', participantVisibility: 'HIDDEN', offerVisibility: 'RANK' },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};

const STARTS_IN_MS = 8_000;
const LOOK_AGAIN_AFTER_MS = 1_000;
const GIVE_UP_AFTER_MS = 40_000;

async function untilLive(auctioneer: ApiSession, auctionId: string): Promise<void> {
  const giveUpAt = Date.now() + GIVE_UP_AFTER_MS;
  while ((await statusOfSeeded(auctioneer, auctionId)) !== 'LIVE') {
    if (Date.now() > giveUpAt) throw new Error(`The auction ${auctionId} did not become live.`);
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
  }
}

const startsSoon = (): string => new Date(Date.now() + STARTS_IN_MS).toISOString();

/**
 * A LIVE auction that people can enter until its close: the auctioneer chose so at publishing.
 * The seed's own live auction closes its entry at the start. It takes open offers for an hour and
 * asks one step before it, the terms; nobody has joined it.
 */
export async function liveAuctionStillOpen(seed: Seed): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const { etag } = await getAuction(auctioneer.api, scheduled.id, []);
  await reschedule(auctioneer.api, scheduled.id, { startTime: startsSoon() }, etag);
  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_CLOSE' });
  await untilLive(auctioneer, scheduled.id);
  return { ...scheduled, status: 'LIVE' };
}

/** Open offers, each a step of 100 above the last: what the seed's own auctions take. */
const OPEN_OFFERS: OfferRulesInput = {
  protocol: { mechanism: 'OPEN', participantVisibility: 'ALIAS', offerVisibility: 'FULL' },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        name: 'Steps',
        order: 1,
        windowDuration: 'PT0S',
        steps: [1, 2, 5],
        value: 100,
      },
    ],
  },
};

interface Run {
  rules: OfferRulesInput;
  startTime: string;
  takesOffersFor: string;
  entryClose: 'AT_START' | 'AT_CLOSE';
}

/** Gives a draft its offer rules and its schedule, and publishes it. It asks no step. */
async function publishDraft(auctioneer: ApiSession, draftId: string, run: Run): Promise<void> {
  // Each change answers a new version of the auction, which the next one sends.
  const version = async () => (await getAuction(auctioneer.api, draftId, [])).etag;

  await setOfferRules(auctioneer.api, draftId, run.rules, await version());
  // Sealed offers can tie, and the backend publishes no such auction without a rule for a tie.
  if (run.rules.protocol.mechanism === 'SEALED') {
    await addPolicy(auctioneer.api, draftId, {
      type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
      name: 'Earliest offer wins a tie',
    });
  }
  await setSchedule(
    auctioneer.api,
    draftId,
    { startTime: run.startTime, endMode: 'DURATION', offerDuration: run.takesOffersFor },
    await version(),
  );
  await publishAuction(auctioneer.api, draftId, { type: run.entryClose });
}

/**
 * A LIVE auction with offer rules the seed has no recipe for: a clock, sealed offers. It runs for
 * five minutes, asks no step, and nobody has joined it.
 */
export async function liveAuctionWith(seed: Seed, rules: OfferRulesInput): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  await publishDraft(auctioneer, draft.id, {
    rules,
    startTime: startsSoon(),
    takesOffersFor: 'PT5M',
    entryClose: 'AT_CLOSE',
  });
  await untilLive(auctioneer, draft.id);
  return { ...draft, status: 'LIVE' };
}

const A_DAY_MS = 24 * 60 * 60_000;

/**
 * A published auction of two listings offered together. The seed's auctions offer one item, and
 * the kind of a unit is chosen when the auction is created: no update makes a bundle of it.
 */
export async function publishedBundleAuction(
  seed: Seed,
  seededAdministrator: ApiSession,
): Promise<SeededAuction & { unitName: string; itemNames: [string, string] }> {
  const { session: auctioneer, username } = await seed.auctioneer();
  const phone = await seed.listing('Phone');
  const strap = await seed.listing('Strap');
  const { data: listing } = await seededAdministrator.api.GET('/api/v1/listings/{id}', {
    params: { path: { id: phone.id } },
  });
  const subCategoryId = listing?.subCategory?.id;
  if (!subCategoryId) throw new Error(`The listing ${phone.id} names no sub-category.`);

  // Title and description are unique on the backend; a listing's name is unique already.
  const title = `Seeded bundle of ${phone.name}`;
  const unitName = 'Phone with strap';
  const { id } = await createAuction(auctioneer.api, {
    type: 'SIMPLE',
    title,
    description: `${title}, made by track 40`,
    direction: 'FORWARD',
    accessibility: 'PUBLIC',
    settings: {
      currency: 'INR',
      timeZone: 'Asia/Kolkata',
      roundingMode: 'HALF_UP',
      auctioneers: [username],
    },
    subCategories: [subCategoryId],
    unit: {
      type: 'BUNDLE',
      name: unitName,
      openingPrice: 12_000,
      items: [
        { id: phone.id, name: phone.name, quantity: 1 },
        { id: strap.id, name: strap.name, quantity: 1 },
      ],
    },
  });
  if (!id) throw new Error(`The backend answered no id for the auction "${title}".`);

  await publishDraft(auctioneer, id, {
    rules: OPEN_OFFERS,
    startTime: new Date(Date.now() + A_DAY_MS).toISOString(),
    takesOffersFor: 'PT1H',
    entryClose: 'AT_START',
  });
  return { id, title, status: 'PUBLISHED', unitName, itemNames: [phone.name, strap.name] };
}

/**
 * Places the lowest open offer the participant may place now, and answers its price. The seed
 * does the same for its own auctions and keeps it to itself (shared change 9 of the track file).
 */
export async function placeLowestOffer(
  participant: ApiSession,
  auctionId: string,
): Promise<number> {
  const path = { id: auctionId };
  const { data: options } = await participant.api.GET(
    '/api/v1/auctions/{id}/participants/me/offer-options',
    { params: { path } },
  );
  if (!options || !isKind(options, 'OPEN') || !options.options) {
    throw new Error(`The auction ${auctionId} does not take open offers now.`);
  }
  const prices = isKind(options.options, 'DISCRETE') ? options.options.prices : null;
  const price = prices?.[0]?.price;
  if (typeof price !== 'number') throw new Error(`The auction ${auctionId} offers no price.`);

  await participant.api.POST('/api/v1/auctions/{id}/offers', {
    params: { path },
    body: {
      type: 'ATOMIC_UNIT_OFFER',
      price,
      roundVersion: options.roundVersion ?? undefined,
      priceRulePolicyId: options.priceRulePolicyId ?? undefined,
    },
  });
  return price;
}

/**
 * Joins a public auction, as a participant does with "Join auction". Answers the id of the
 * participant's new record, which the auctioneer's calls on a participant name.
 */
export async function join(participant: ApiSession, auctionId: string): Promise<string> {
  const { data } = await participant.api.POST('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (!data?.id) throw new Error(`Joining the auction ${auctionId} answered no participant.`);
  return data.id;
}

/** The id of the person's own record in an auction they joined, which the auctioneer's calls name. */
export async function ownParticipantIdOf(
  participant: ApiSession,
  auctionId: string,
): Promise<string> {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (!data?.id) throw new Error(`No record in the auction ${auctionId}: did the person join?`);
  return data.id;
}

// ---------- an auction that asks for a step of every kind

/** The steps of `publishedAuctionWithSteps`, by the names a participant reads. */
export const STEP_NAMES = {
  terms: 'Terms and Conditions',
  profile: 'Who is bidding',
  company: 'About your company',
  bank: 'Refund account',
  deposit: 'Deposit',
} as const;

export type SeededStep = keyof typeof STEP_NAMES;

/** What the two forms of the seeded steps ask, answered. */
export const FORM_ANSWERS = { company: 'Acme Traders', staff: 4 } as const;

/** The bank details step of the seeded steps is due this long before the start. */
export const BANK_STEP_DEADLINE = 'PT30M';
export const BANK_STEP_DEADLINE_MS = 30 * 60_000;

/** A form of two fields, made as an administrator makes one under Metadata. */
async function seedFormTypeId(administrator: ApiSession): Promise<string> {
  const name = `Bidder profile ${uniqueName('form')}`;
  const made = await administrator.api.POST('/api/v1/meta-data/managed-types', {
    body: {
      name,
      // The backend takes a description only once (BF-20-22), so it carries the run's name too.
      description: `Who is bidding: ${name}`,
      type: 'FORM',
      properties: [
        { name: 'company', label: 'Company', dataType: 'STRING' },
        { name: 'staff', label: 'Staff', dataType: 'INTEGER' },
      ],
    },
  });
  if (!made.data?.id) throw new Error('The backend answered no id for the new form.');
  return made.data.id;
}

export interface AuctionWithSteps extends SeededAuction {
  /** When the auction starts, as the backend keeps it. */
  startTime: string;
}

/**
 * A published auction that asks for a step of every kind before it, in this order: the seed's
 * terms (mandatory), a participation form the auctioneer approves (mandatory), a custom form
 * (optional), bank details (optional, due half an hour before the start) and a deposit paid
 * outside the platform (mandatory). A step is added only until the auction is published.
 */
export async function publishedAuctionWithSteps(
  seed: Seed,
  seededAdministrator: ApiSession,
): Promise<AuctionWithSteps> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const typeId = await seedFormTypeId(seededAdministrator);
  const before = { phase: 'PRE_AUCTION' } as const;

  await addStep(auctioneer.api, scheduled.id, {
    ...before,
    type: 'PARTICIPATION_FORM_STEP',
    name: STEP_NAMES.profile,
    description: 'The auctioneer checks what you give here.',
    mandatory: true,
    manualApproval: true,
    typeId,
    revision: 1,
  });
  await addStep(auctioneer.api, scheduled.id, {
    ...before,
    type: 'FORM_STEP',
    name: STEP_NAMES.company,
    description: 'A few facts about your company.',
    mandatory: false,
    typeId,
    revision: 1,
  });
  await addStep(auctioneer.api, scheduled.id, {
    ...before,
    type: 'BANK_DETAIL_FORM_STEP',
    name: STEP_NAMES.bank,
    description: 'Where a deposit goes back to.',
    mandatory: false,
    deadline: BANK_STEP_DEADLINE,
  });
  await addStep(auctioneer.api, scheduled.id, {
    ...before,
    type: 'PRE_AUCTION_PAYMENT_STEP',
    name: STEP_NAMES.deposit,
    description: 'A deposit to take part.',
    mandatory: true,
    mode: 'OFFLINE',
    heads: [
      {
        name: 'Deposit',
        description: 'Returned to who does not win',
        value: 500,
        type: 'DEPOSIT',
        basis: 'FIXED_AMOUNT',
        refundTerms: {
          noAward: 'REFUNDABLE',
          settlement: 'REFUNDABLE',
          unfulfilment: 'NON_REFUNDABLE',
        },
      },
    ],
  });

  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  const { data } = await getAuction(auctioneer.api, scheduled.id, []);
  return { ...scheduled, status: 'PUBLISHED', startTime: data.schedule?.startTime ?? '' };
}

/** The ids of the seeded steps, as the auction's page names them to the participant. */
export async function stepIdsOf(
  participant: ApiSession,
  auctionId: string,
): Promise<Record<SeededStep, string>> {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auctionId } },
  });
  const idOf = (name: string) => {
    const id = data?.workflow?.find((step) => step.name === name)?.id;
    if (!id) throw new Error(`The auction ${auctionId} shows no step “${name}”.`);
    return id;
  };
  return {
    terms: idOf(STEP_NAMES.terms),
    profile: idOf(STEP_NAMES.profile),
    company: idOf(STEP_NAMES.company),
    bank: idOf(STEP_NAMES.bank),
    deposit: idOf(STEP_NAMES.deposit),
  };
}

/** The participant completes a step of theirs, or changes one, as the checklist sends it. */
export async function sendStep(
  participant: ApiSession,
  auctionId: string,
  step: OwnStepRequest,
  how: 'COMPLETE' | 'CHANGE' = 'COMPLETE',
): Promise<void> {
  const send = how === 'COMPLETE' ? completeOwnStep : changeOwnStep;
  await send(participant.api, auctionId, step);
}

/** A moment ago, as the backend takes an instant: a payment is never made in the future. */
const aMomentAgo = () => new Date(Date.now() - 60_000).toISOString().replace('Z', '+00:00');

/** One step of one participant, as the auctioneer's calls name it. */
export interface StepOfParticipant {
  auctionId: string;
  participantId: string;
  stepId: string;
}

const pathOf = ({ auctionId, participantId, stepId }: StepOfParticipant) => ({
  id: auctionId,
  participantId,
  stepId,
});

/** The auctioneer rejects a submitted step, with the reason the participant reads. */
export async function rejectStep(
  auctioneer: ApiSession,
  step: StepOfParticipant,
  reason: string,
): Promise<void> {
  await auctioneer.api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/reject',
    { params: { path: pathOf(step) }, body: { reason } },
  );
}

/** The auctioneer confirms a submitted step: it is completed. */
export async function confirmStep(auctioneer: ApiSession, step: StepOfParticipant): Promise<void> {
  await auctioneer.api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/confirm',
    { params: { path: pathOf(step) } },
  );
}

/** The auctioneer skips an optional step in the participant's place. */
export async function skipStepFor(auctioneer: ApiSession, step: StepOfParticipant): Promise<void> {
  await auctioneer.api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow/{stepId}/skip',
    { params: { path: pathOf(step) } },
  );
}

/** The auctioneer records a deposit the participant paid at the office: the step is completed for them. */
export async function recordDepositFor(
  auctioneer: ApiSession,
  { auctionId, participantId, stepId }: StepOfParticipant,
  reference: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/participants/{participantId}/workflow', {
    params: { path: { id: auctionId, participantId } },
    body: { id: stepId, type: 'PRE_AUCTION_PAYMENT_STEP', reference, paidAt: aMomentAgo() },
  });
}

/** The row of a step in the steps section of the auction page, by the step's name. */
export const stepRow = (page: Page, name: string): Locator =>
  page.locator('[data-slot="auction-step"]').filter({
    // By its own name only: another step's note may name this one too.
    has: page.locator('[data-slot="step-name"]').getByText(name, { exact: true }),
  });

/** What is left before the first offer, as the steps section says it. */
export const stepsLeft = (page: Page): Locator => page.locator('[data-slot="steps-left"]');

/** The browse grid of the home page. */
export const browseGrid = (page: Page): Locator => page.locator('#auctions');

/** Searches the grid for an auction by its title, which no other auction has. */
export async function searchGridFor(page: Page, title: string): Promise<void> {
  await browseGrid(page).getByRole('searchbox', { name: 'Search auctions' }).fill(title);
}

/** The card of an auction in the grid. */
export const cardOf = (page: Page, title: string): Locator =>
  browseGrid(page).locator('[data-slot="auction-card"]').filter({ hasText: title });

/** The auction page of a participant or a visitor. */
export const auctionPagePath = (auctionId: string): string => `/auctions/${auctionId}`;

/** The panel of the auction page: `data-state` names what the auction is to the viewer. */
export const actionPanel = (page: Page): Locator =>
  page.locator('[data-slot="auction-action-panel"]');

/** The price block of the panel: `data-kind` names which price it shows. */
export const panelPrice = (page: Page): Locator => page.locator('[data-slot="panel-price"]');

/** What the page says when the backend does not show the auction to the viewer. */
export const auctionGone = (page: Page): Locator => page.locator('[data-slot="auction-gone"]');

/** The rows of the steps section of the auction page. */
export const stepRows = (page: Page): Locator => page.locator('[data-slot="auction-step"]');

/** Completes the one step of a seeded auction, the terms: the participant may then make offers. */
export async function acceptTerms(participant: ApiSession, auctionId: string): Promise<void> {
  const path = { id: auctionId };
  const { data: auction } = await participant.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path },
  });
  const termsStepId = auction?.workflow?.[0]?.id;
  if (!termsStepId) throw new Error(`The auction ${auctionId} shows the participant no step.`);
  await participant.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path },
    body: { id: termsStepId, type: 'TNC_FORM_STEP' },
  });
}

/** The auctioneer tells a user about a public auction: a notice, which is no participation. */
export async function tellAbout(
  auctioneer: ApiSession,
  auctionId: string,
  username: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/invitations', {
    params: { path: { id: auctionId } },
    body: { loginName: username, forceReInvite: false },
  });
}

/** The auctioneer takes someone who takes part out of the auction, for good. */
export async function revoke(
  auctioneer: ApiSession,
  auctionId: string,
  participantId: string,
  reason: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/participants/{participantId}/revoke', {
    params: { path: { id: auctionId, participantId } },
    body: { comments: reason },
  });
}

export async function cancelAuction(
  auctioneer: ApiSession,
  auctionId: string,
  reason: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/cancel', {
    params: { path: { id: auctionId } },
    body: { reason },
  });
}

/** The dialog of one step of the checklist. */
export const stepDialog = (page: Page): Locator => page.locator('[data-slot="step-dialog"]');

/** How far the participant is with a step, as the backend keeps it. */
export async function stateOfStep(
  participant: ApiSession,
  auctionId: string,
  stepId: string,
): Promise<string | undefined> {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  const state = data?.stepProgress?.find((progress) => progress.stepId === stepId)?.state;
  return state ? Object.keys(state)[0] : undefined;
}

// ---------- an auction whose forms ask for every kind of answer

/** What `publishedAuctionWithForms` asks: the labels a participant reads. */
export const FORM_LABELS = {
  occupation: 'Occupation',
  sector: 'Sector',
  company: 'Company',
  companyName: 'Company name',
  employees: 'Employees',
  brands: 'Brands',
  licence: 'Trade licence',
} as const;

/** The form designer's own sentences for a broken answer. */
export const FORM_REFUSALS = {
  occupation: 'Enter your occupation',
  companyName: 'Enter the company name',
} as const;

/**
 * A form with a required text, a choice, a group (a required text and a number), a list and a
 * file, made as an administrator makes one under Metadata.
 */
async function seedRichFormTypeId(administrator: ApiSession): Promise<string> {
  const name = `Bidder form ${uniqueName('form')}`;
  const made = await administrator.api.POST('/api/v1/meta-data/managed-types', {
    body: {
      name,
      // The backend takes a description only once (BF-20-22), so it carries the run's name too.
      description: `Everything about a bidder: ${name}`,
      type: 'FORM',
      properties: [
        {
          name: 'occupation',
          label: FORM_LABELS.occupation,
          dataType: 'STRING',
          validators: [{ type: 'NOT_BLANK', message: FORM_REFUSALS.occupation }],
        },
        {
          name: 'sector',
          label: FORM_LABELS.sector,
          dataType: 'STRING',
          validators: [
            {
              type: 'ONE_OF',
              message: 'Choose a sector',
              options: [
                { value: 'TRADE', label: 'Trade' },
                { value: 'INDUSTRY', label: 'Industry' },
              ],
            },
          ],
        },
        {
          name: 'company',
          label: FORM_LABELS.company,
          dataType: 'GROUP',
          properties: [
            {
              name: 'name',
              label: FORM_LABELS.companyName,
              dataType: 'STRING',
              validators: [{ type: 'NOT_BLANK', message: FORM_REFUSALS.companyName }],
            },
            { name: 'size', label: FORM_LABELS.employees, dataType: 'INTEGER' },
          ],
        },
        {
          name: 'brands',
          label: FORM_LABELS.brands,
          dataType: 'LIST',
          items: { dataType: 'STRING' },
        },
        { name: 'licence', label: FORM_LABELS.licence, dataType: 'FILE' },
      ],
    } as never,
  });
  const id = (made.data as { id?: string } | undefined)?.id;
  if (!id) throw new Error('The backend answered no id for the new form.');
  return id;
}

/** The steps of `publishedAuctionWithForms`, by the names a participant reads. */
export const FORM_STEP_NAMES = {
  terms: 'Terms and Conditions',
  profile: 'Who is bidding',
  company: 'About your company',
} as const;

/**
 * A published auction with two form steps after its terms, both asking the rich form: a
 * participation form the auctioneer approves ("Who is bidding", mandatory) and a custom form
 * nobody approves ("About your company", optional).
 */
export async function publishedAuctionWithForms(
  seed: Seed,
  seededAdministrator: ApiSession,
): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const typeId = await seedRichFormTypeId(seededAdministrator);
  const form = { phase: 'PRE_AUCTION', typeId, revision: 1 } as const;

  await addStep(auctioneer.api, scheduled.id, {
    ...form,
    type: 'PARTICIPATION_FORM_STEP',
    name: FORM_STEP_NAMES.profile,
    description: 'The auctioneer checks what you give here.',
    mandatory: true,
    manualApproval: true,
  });
  await addStep(auctioneer.api, scheduled.id, {
    ...form,
    type: 'FORM_STEP',
    name: FORM_STEP_NAMES.company,
    description: 'A few facts about your company.',
    mandatory: false,
  });
  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** The ids of the steps of `publishedAuctionWithForms`. */
export async function formStepIdsOf(
  participant: ApiSession,
  auctionId: string,
): Promise<Record<keyof typeof FORM_STEP_NAMES, string>> {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auctionId } },
  });
  const idOf = (name: string) => {
    const id = data?.workflow?.find((step) => step.name === name)?.id;
    if (!id) throw new Error(`The auction ${auctionId} shows no step “${name}”.`);
    return id;
  };
  return {
    terms: idOf(FORM_STEP_NAMES.terms),
    profile: idOf(FORM_STEP_NAMES.profile),
    company: idOf(FORM_STEP_NAMES.company),
  };
}

/** The participant's answers to a form step of theirs, as the backend keeps them. */
export async function answersOf(
  participant: ApiSession,
  auctionId: string,
  stepId: string,
): Promise<Record<string, unknown>> {
  const form = await getOwnStepForm(participant.api, auctionId, stepId);
  return (form.values ?? {}) as Record<string, unknown>;
}

/** The auctioneer fills a form step in a participant's place. */
export async function enterFormFor(
  auctioneer: ApiSession,
  step: StepOfParticipant,
  type: 'PARTICIPATION_FORM_STEP' | 'FORM_STEP',
  answers: Record<string, unknown>,
): Promise<void> {
  const answer = await auctioneer.api.POST(
    '/api/v1/auctions/{id}/participants/{participantId}/workflow',
    {
      params: { path: { id: step.auctionId, participantId: step.participantId } },
      body: { id: step.stepId, type, answers } as never,
    },
  );
  if (answer.error) throw new Error(`Entering the form answered ${answer.response.status}.`);
}

/** A small PDF to give as a file of a form. */
export const pdfFileNamed = (name: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from(ONE_PAGE_PDF),
});

// ---------- bank accounts of a participant

let accountsMade = 0;

/** An account number nobody has used in this run. */
function newAccountNo(): string {
  accountsMade += 1;
  return `${Date.now()}${accountsMade}`.slice(-12).padStart(12, '5');
}

/**
 * Gives a participant bank accounts as they add them in their profile, the first one primary.
 * Answers them as the backend keeps them, the primary first.
 */
export async function giveBankAccounts(
  participant: ApiSession,
  count: number,
): Promise<BankAccount[]> {
  const banks = await listBanks(participant.api);
  for (let index = 0; index < count; index += 1) {
    const bank = banks[index % banks.length]!;
    await addOwnBankAccount(participant.api, {
      bank: bank.id,
      ifscCode: `${bank.ifscPrefix}0${String(100000 + index)}`,
      accountNo: newAccountNo(),
      cancelCheck: ONE_DOT_PNG,
      primary: index === 0,
    });
  }
  const accounts = await listOwnBankAccounts(participant.api);
  return [...accounts].sort((one, other) => Number(other.primary) - Number(one.primary));
}

/** The refund account the auction has from the participant, as their record keeps it. */
export async function givenBankAccountOf(participant: ApiSession, auctionId: string) {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  return data?.bankDetail ?? null;
}

// ---------- an auction that asks for payments

/** The payment steps of `publishedAuctionWithPayments`, by the names a participant reads. */
export const PAYMENT_STEP_NAMES = {
  online: 'Entry payment',
  offline: 'Office deposit',
  winner: 'Winning amount',
} as const;

/**
 * A published auction with its terms and three payments: "Entry payment" before the auction,
 * online and mandatory (an EMD of 500 counted towards the price, a bid security of 2% of the
 * opening price, a participation fee of 100 and 18% GST on the fee: 818 at the seed's opening
 * price of 10,000); "Office deposit" before the auction, paid outside the platform and optional
 * (250); and the winner's "Winning amount" after it, the whole price, within 72 hours.
 */
export async function publishedAuctionWithPayments(seed: Seed): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const returned = {
    noAward: 'REFUNDABLE',
    settlement: 'REFUNDABLE',
    unfulfilment: 'NON_REFUNDABLE',
  } as const;
  const kept = {
    noAward: 'NON_REFUNDABLE',
    settlement: 'NON_REFUNDABLE',
    unfulfilment: 'NON_REFUNDABLE',
  } as const;

  await addStep(auctioneer.api, scheduled.id, {
    phase: 'PRE_AUCTION',
    type: 'PRE_AUCTION_PAYMENT_STEP',
    name: PAYMENT_STEP_NAMES.online,
    description: 'Paid before the start.',
    mandatory: true,
    mode: 'ONLINE',
    heads: [
      {
        name: 'EMD',
        description: 'A security for your bids',
        value: 500,
        type: 'DEPOSIT',
        basis: 'FIXED_AMOUNT',
        refundTerms: { ...returned, settlement: 'CREDITED' },
      },
      {
        name: 'Bid security',
        description: 'Two percent of the opening price',
        value: 2,
        type: 'DEPOSIT',
        basis: 'PERCENTAGE_OF_PRICE',
        refundTerms: returned,
      },
      {
        name: 'Participation fee',
        description: 'For taking part',
        value: 100,
        type: 'FEE',
        basis: 'FIXED_AMOUNT',
        refundTerms: kept,
      },
      {
        name: 'GST',
        description: 'On the fee',
        value: 18,
        type: 'TAX',
        basis: 'PERCENTAGE_OF_HEAD',
        baseHead: 'Participation fee',
      },
    ],
  });
  await addStep(auctioneer.api, scheduled.id, {
    phase: 'PRE_AUCTION',
    type: 'PRE_AUCTION_PAYMENT_STEP',
    name: PAYMENT_STEP_NAMES.offline,
    description: 'Paid at the office.',
    mandatory: false,
    mode: 'OFFLINE',
    heads: [
      {
        name: 'Deposit',
        description: 'Returned to who does not win',
        value: 250,
        type: 'DEPOSIT',
        basis: 'FIXED_AMOUNT',
        refundTerms: returned,
      },
    ],
  });
  // A deposit counted towards the price needs a payment after the auction that collects it.
  const rules = await auctioneer.api.POST('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: scheduled.id } },
    body: {
      steps: [
        {
          type: 'POST_AUCTION_PAYMENT_STEP',
          name: PAYMENT_STEP_NAMES.winner,
          description: 'The price, less the EMD.',
          mandatory: true,
          mode: 'OFFLINE',
          deadline: 'PT72H',
          heads: [
            {
              name: 'Price',
              description: 'The winning price',
              value: 100,
              type: 'PRICE',
              basis: 'PERCENTAGE_OF_PRICE',
              refundTerms: { unfulfilment: 'REFUNDABLE' },
            },
          ],
        },
      ],
      reminderLeads: ['PT1H'],
      missedDeadlineAction: 'AWAIT_DECISION',
    },
  });
  if (rules.error) throw new Error(`The rules after the close answered ${rules.response.status}.`);

  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** The steps of `awardedAuctionWithCreditedDeposit`, by the names a participant reads. */
export const CREDITED_STEP_NAMES = { deposit: 'EMD', winner: 'Winning amount' } as const;

/** What the EMD of `awardedAuctionWithCreditedDeposit` is: counted towards the price at the award. */
export const CREDITED_DEPOSIT = 500;

async function untilStatusIs(
  auctioneer: ApiSession,
  auctionId: string,
  status: SeededAuction['status'],
): Promise<void> {
  const giveUpAt = Date.now() + GIVE_UP_AFTER_MS;
  while ((await statusOfSeeded(auctioneer, auctionId)) !== status) {
    if (Date.now() > giveUpAt)
      throw new Error(`The auction ${auctionId} did not become ${status}.`);
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
  }
}

export interface AwardedWithCredit extends SeededAuction {
  /** The price the winner offered, which the award is at. */
  price: number;
}

/**
 * An auction of its own, run to its award: before it a deposit "EMD" of 500 that counts towards
 * the price, paid outside the platform; after it the winner's "Winning amount", the whole price.
 * `winner` joins, the auctioneer enters their deposit, they place the one offer, and the
 * backend's clock closes the auction and awards it to them (half a minute in all).
 */
export async function awardedAuctionWithCreditedDeposit(
  seed: Seed,
  winner: ApiSession,
): Promise<AwardedWithCredit> {
  const { session: auctioneer } = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  // With the reminders a step that is due at the start needs, which adding one step cannot say.
  const before = await auctioneer.api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id: draft.id } },
    body: {
      steps: [
        {
          type: 'PRE_AUCTION_PAYMENT_STEP',
          name: CREDITED_STEP_NAMES.deposit,
          description: 'A security for your bids.',
          mandatory: true,
          mode: 'OFFLINE',
          heads: [
            {
              name: 'EMD',
              description: 'Counts towards the price',
              value: CREDITED_DEPOSIT,
              type: 'DEPOSIT',
              basis: 'FIXED_AMOUNT',
              refundTerms: {
                noAward: 'REFUNDABLE',
                settlement: 'CREDITED',
                unfulfilment: 'NON_REFUNDABLE',
              },
            },
          ],
        },
      ],
      reminderLeads: ['PT1S'],
    },
  });
  if (before.error)
    throw new Error(`The rules before the start answered ${before.response.status}.`);
  const rules = await auctioneer.api.POST('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: draft.id } },
    body: {
      steps: [
        {
          type: 'POST_AUCTION_PAYMENT_STEP',
          name: CREDITED_STEP_NAMES.winner,
          description: 'The price, less the EMD.',
          mandatory: true,
          mode: 'OFFLINE',
          deadline: 'PT72H',
          heads: [
            {
              name: 'Price',
              description: 'The winning price',
              value: 100,
              type: 'PRICE',
              basis: 'PERCENTAGE_OF_PRICE',
              refundTerms: { unfulfilment: 'REFUNDABLE' },
            },
          ],
        },
      ],
      reminderLeads: ['PT1H'],
      missedDeadlineAction: 'AWAIT_DECISION',
    },
  });
  if (rules.error) throw new Error(`The rules after the close answered ${rules.response.status}.`);
  await publishDraft(auctioneer, draft.id, {
    rules: OPEN_OFFERS,
    startTime: startsSoon(),
    takesOffersFor: 'PT15S',
    // Entry until the close: joining and the deposit do not race the start.
    entryClose: 'AT_CLOSE',
  });

  const participantId = await join(winner, draft.id);
  const { data: visible } = await winner.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: draft.id } },
  });
  const depositId = visible?.workflow?.find(
    (step) => step.name === CREDITED_STEP_NAMES.deposit,
  )?.id;
  if (!depositId) throw new Error(`The auction ${draft.id} shows no deposit step.`);
  await recordDepositFor(
    auctioneer,
    { auctionId: draft.id, participantId, stepId: depositId },
    'Cheque 000500',
  );

  await untilLive(auctioneer, draft.id);
  const price = await placeLowestOffer(winner, draft.id);
  await untilStatusIs(auctioneer, draft.id, 'AWARDED');
  return { ...draft, status: 'AWARDED', price };
}
