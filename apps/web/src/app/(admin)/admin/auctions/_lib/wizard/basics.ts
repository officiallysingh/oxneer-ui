/**
 * What the Basics screen sends of an auction: the whole of a new one, and of a saved one only
 * what the person changed. The form is the old wizard's (`BasicsState`), fixed in place.
 */
import type { ApiProblem, AuctionChange, AuctionCreation } from '@oxneer/api';

import { durationToSeconds } from '@/lib/format/duration';

import { usernamesOf } from './auctioneers';
import { AUCTION_TYPE } from './payload';
import { reservePolicyOf } from './reserve';
import { subCategoryIdsOf } from './subCategories';
import { unitOf } from './unit';
import type { BasicsState, StartEmail } from './types';

type SettingsChange = NonNullable<AuctionChange['settings']>;

/** The backend takes at most this many tags (setup.md, "Create"). */
export const MAX_TAGS = 15;
const TAG_MIN_LENGTH = 2;
const TAG_MAX_LENGTH = 10;
/** Letters or digits, words separated by single spaces: the backend's own pattern. */
const TAG_PATTERN = /^[a-zA-Z0-9]+( [a-zA-Z0-9]+)*$/;

/** The email about the start goes out at the start or at least this long before it. */
export const START_EMAIL_MIN_MINUTES = 5;
const AT_THE_START = 'PT0S';

// ---------- tags

/** Why a text is no tag, or null when it is one. */
export function tagProblem(tag: string): string | null {
  const fits = tag.length >= TAG_MIN_LENGTH && tag.length <= TAG_MAX_LENGTH;
  if (fits && TAG_PATTERN.test(tag)) return null;
  return `"${tag}" is no tag: a tag has ${TAG_MIN_LENGTH} to ${TAG_MAX_LENGTH} letters or digits, words separated by single spaces.`;
}

/**
 * What is already wrong with a tag while it is typed: a character no tag has, or too many of
 * them. That it is still too short is said only when it is added.
 */
export function tagProblemWhileTyping(typed: string): string | null {
  const text = typed.trim();
  const canStillBecomeATag = text.length <= TAG_MAX_LENGTH && /^[a-zA-Z0-9 ]*$/.test(text);
  return canStillBecomeATag ? null : tagProblem(text);
}

/** Why a typed text can't be added to the tags, or null when it can. */
export function tagCannotBeAdded(tag: string, tags: string[]): string | null {
  if (tags.length >= MAX_TAGS) return `An auction has at most ${MAX_TAGS} tags.`;
  const sameTag = tags.some((existing) => existing.toLowerCase() === tag.toLowerCase());
  if (sameTag) return `"${tag}" is already a tag of this auction.`;
  return tagProblem(tag);
}

// ---------- the email about the start

/** Minutes typed in digits alone, or null: the check and the request read the same number. */
function wholeMinutesOf(typed: string): number | null {
  const digits = typed.trim();
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** The lead a request sends: none for no email, `PT0S` at the start, minutes before it. */
export function startEmailLeadOf(
  basics: Pick<BasicsState, 'startEmail' | 'startEmailMinutes'>,
): string | null {
  if (basics.startEmail === 'OFF') return null;
  if (basics.startEmail === 'AT_START') return AT_THE_START;
  return `PT${wholeMinutesOf(basics.startEmailMinutes) ?? 0}M`;
}

/** The saved lead as the form holds it. The backend may write minutes as hours (`PT1H`). */
export function startEmailOf(
  lead: string | null | undefined,
): Pick<BasicsState, 'startEmail' | 'startEmailMinutes'> {
  if (!lead) return { startEmail: 'OFF', startEmailMinutes: '' };
  const minutes = Math.round(durationToSeconds(lead) / 60);
  if (minutes === 0) return { startEmail: 'AT_START', startEmailMinutes: '' };
  return { startEmail: 'BEFORE', startEmailMinutes: String(minutes) };
}

/** Why the chosen time of the email can't be saved, or null when it can. */
export function startEmailProblem(
  startEmail: StartEmail,
  startEmailMinutes: string,
): string | null {
  if (startEmail !== 'BEFORE') return null;
  const minutes = wholeMinutesOf(startEmailMinutes);
  if (minutes !== null && minutes >= START_EMAIL_MIN_MINUTES) return null;
  return `Enter whole minutes, at least ${START_EMAIL_MIN_MINUTES}: the email goes out at the start or at least ${START_EMAIL_MIN_MINUTES} minutes before it.`;
}

// ---------- what is sent

/** An auction's texts, direction, access, settings, tags and unit, as its `PATCH` takes them. */
function basicsOf(basics: BasicsState): AuctionChange {
  const unit = unitOf(basics);
  return {
    title: basics.title.trim(),
    // A text left empty is not sent: the backend keeps a saved text, it cannot remove one (BF-20-05).
    ...(basics.description.trim() ? { description: basics.description.trim() } : {}),
    ...(basics.referenceId.trim() ? { referenceId: basics.referenceId.trim() } : {}),
    direction: basics.direction,
    accessibility: basics.accessibility,
    settings: {
      currency: basics.currencyUnit,
      timeZone: basics.timeZone,
      roundingMode: basics.roundingMode as SettingsChange['roundingMode'],
      // null turns the email off; left out, the backend keeps it.
      startEmailLead: startEmailLeadOf(basics),
      // Sent whole: whoever is not in the list is no auctioneer any more.
      auctioneers: usernamesOf(basics.auctioneers),
    },
    // Sent whole, as ids: the auction's categories follow from them.
    subCategories: subCategoryIdsOf(basics.subCategories),
    // The tags are sent whole: an empty list removes them all.
    tags: basics.tags,
    // The unit is sent whole, without an id: the backend keeps the one it gave.
    ...(unit ? { unit } : {}),
  };
}

/** The entries of `now` that differ from `before`. Both are plain data, so their JSON tells them apart. */
function changedEntries<Values extends object>(before: Values, now: Values): Partial<Values> {
  const changed = Object.entries(now).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof Values]),
  );
  return Object.fromEntries(changed) as Partial<Values>;
}

function withoutSettings(change: AuctionChange): Omit<AuctionChange, 'settings'> {
  const rest = { ...change };
  delete rest.settings;
  return rest;
}

/**
 * What the person changed on the Basics screen since it was last saved, or null when nothing.
 * Only that is sent: a `PATCH` changes what it is sent, and a field a colleague saved meanwhile
 * must not be sent back as this form still shows it.
 */
export function basicsChangeSince(saved: BasicsState, now: BasicsState): AuctionChange | null {
  const before = basicsOf(saved);
  const after = basicsOf(now);

  // Of the settings only those sent change, so they are compared one by one.
  const settings = changedEntries(before.settings ?? {}, after.settings ?? {});
  const change: AuctionChange = {
    ...changedEntries(withoutSettings(before), withoutSettings(after)),
    ...(Object.keys(settings).length > 0 ? { settings } : {}),
  };
  return Object.keys(change).length > 0 ? change : null;
}

/** The new auction as `POST /auctions` takes it, or null while the unit is not complete. */
export function auctionCreationOf(basics: BasicsState): AuctionCreation | null {
  const unit = unitOf(basics);
  if (!unit) return null;
  const startEmailLead = startEmailLeadOf(basics);
  const reservePricePolicy = reservePolicyOf(basics);

  return {
    type: AUCTION_TYPE,
    title: basics.title.trim(),
    description: basics.description.trim() || null,
    ...(basics.referenceId.trim() ? { referenceId: basics.referenceId.trim() } : {}),
    direction: basics.direction,
    accessibility: basics.accessibility,
    settings: {
      currency: basics.currencyUnit,
      timeZone: basics.timeZone,
      roundingMode: basics.roundingMode,
      ...(startEmailLead ? { startEmailLead } : {}),
      auctioneers: usernamesOf(basics.auctioneers),
    },
    subCategories: subCategoryIdsOf(basics.subCategories),
    tags: basics.tags,
    unit,
    ...(reservePricePolicy
      ? { reservePricePolicy: reservePricePolicy as AuctionCreation['reservePricePolicy'] }
      : {}),
  };
}

// ---------- a refusal, on the field it is about

/** The form's field for each property the backend names in a violation. */
const FIELD_OF_PROPERTY: Record<string, string> = {
  title: 'title',
  description: 'description',
  referenceId: 'referenceId',
  tags: 'tags',
  'tags[]': 'tags',
  'settings.startEmailLeadAllowed': 'startEmail',
  'settings.currencySupported': 'currency',
  'settings.roundingModeSupported': 'roundingMode',
  'settings.auctioneers': 'auctioneers',
  subCategories: 'subCategories',
  unitOffered: 'unitType',
  'unit.items': 'items',
  'unit.item.quantity': 'items',
  // A bundle's item is named without its place in the list (BF-20-10).
  'unit.items[].quantity': 'items',
  'unit.name': 'unitName',
  'unit.openingPrice': 'openingPrice',
};

/**
 * A text another auction has is refused with `conflict` and names its field only in its
 * sentence ("An auction with this title already exists"). A description has no sentence of its
 * own (BF-00-17), so it stays without a field.
 */
function fieldOfConflict(detail: string): string | null {
  if (/\btitle\b/i.test(detail)) return 'title';
  if (/\breference\b/i.test(detail)) return 'referenceId';
  return null;
}

/** The refusals of a named user who cannot be named: each says who and why in its sentence. */
const AUCTIONEER_REFUSALS = [
  'auctioneer-not-found',
  'auctioneer-disabled',
  'auctioneer-lacks-permission',
];

/** Whether a save was refused for one of the people named: the candidates are then read again. */
export function isAuctioneerRefusal(problem: ApiProblem): boolean {
  return AUCTIONEER_REFUSALS.includes(problem.code);
}

/** The refusals of a unit, each on the field the person changes to answer it. */
const FIELD_OF_UNIT_REFUSAL: Record<string, string> = {
  'unit-opening-price-too-precise': 'openingPrice',
  // The sentence names neither the listing nor its stock (BF-20-10): each row says what it can take.
  'listing-not-enough-quantity-available': 'items',
  'listing-not-found': 'items',
  'unit-update-type-mismatch': 'unitType',
};

/**
 * The refusals of the reserve price. On this screen it is the only policy with an amount, so a
 * too precise one is the reserve's.
 */
const RESERVE_REFUSALS = ['policy-amount-too-precise', 'reserve-price-not-with-first-acceptance'];

/** A chosen sub-category the master data no longer has. Its sentence says which, by id. */
const SUB_CATEGORY_GONE = 'auction-sub-category-not-found';

/** Whether a save was refused for a sub-category that is gone: what can be chosen is read again. */
export function isSubCategoryRefusal(problem: ApiProblem): boolean {
  return problem.code === SUB_CATEGORY_GONE;
}

export interface RefusalOnFields {
  /** The backend's sentences by the form's field. */
  errors: Record<string, string>;
  /** Every part of the refusal has a field: nothing is left to say beside the form. */
  allShown: boolean;
}

/** Where on the Basics form a refusal of its save belongs. */
export function basicsRefusalOnFields(problem: ApiProblem): RefusalOnFields {
  if (isAuctioneerRefusal(problem)) {
    return { errors: { auctioneers: problem.detail }, allShown: true };
  }
  const unitField = FIELD_OF_UNIT_REFUSAL[problem.code];
  if (unitField) return { errors: { [unitField]: problem.detail }, allShown: true };
  if (problem.code === SUB_CATEGORY_GONE) {
    return { errors: { subCategories: problem.detail }, allShown: true };
  }
  if (RESERVE_REFUSALS.includes(problem.code)) {
    return { errors: { reserveAmount: problem.detail }, allShown: true };
  }
  if (problem.code === 'conflict') {
    const field = fieldOfConflict(problem.detail);
    return field
      ? { errors: { [field]: problem.detail }, allShown: true }
      : { errors: {}, allShown: false };
  }

  const errors: Record<string, string> = {};
  let withoutField = 0;
  for (const violation of problem.violations) {
    const field = violation.field ? FIELD_OF_PROPERTY[violation.field] : undefined;
    if (!field) withoutField += 1;
    // Several violations of one field (two bad tags) say the same sentence: the first stands.
    else errors[field] ??= violation.message;
  }
  return { errors, allShown: problem.violations.length > 0 && withoutField === 0 };
}
