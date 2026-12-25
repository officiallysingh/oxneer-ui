/**
 * The Offer rules screen's form (brief B2; setup guide, "Screen 2: Offer rules"): the protocol,
 * which is the mechanism with what participants see, and the rules that mechanism takes.
 *
 * Until they are set, the screen is one form and its save sets them together. Afterwards the
 * protocol changes as one block and each rule on its own.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type AuctionMechanismName,
  type AuctionProtocolInput,
  type OfferRulesInput,
  type OfferVisibilityName,
  type ParticipantVisibilityName,
  type PriceRulePolicyInput,
} from '@oxneer/api';
import { z } from 'zod';

import type { PriceMoveType, PriceWindow } from './types';

export const MECHANISMS = ['OPEN', 'SEALED', 'CLOCKED'] as const satisfies AuctionMechanismName[];
const OFFER_VISIBILITIES = [
  'FULL',
  'PRICE',
  'RANK',
  'HIDDEN',
] as const satisfies OfferVisibilityName[];
const PARTICIPANT_VISIBILITIES = [
  'PUBLIC',
  'ALIAS',
  'HIDDEN',
] as const satisfies ParticipantVisibilityName[];

export interface OfferRulesValues {
  mechanism: AuctionMechanismName;
  offerVisibility: OfferVisibilityName;
  /**
   * How the others are shown. It counts with full offers only; what was chosen is kept while
   * another offer visibility is tried, and `HIDDEN` is sent meanwhile.
   */
  participantVisibility: ParticipantVisibilityName;
  /** The price rules of an open auction, in the order they run. The last runs until the close. */
  rules: PriceWindow[];
}

/** The fields of the form a problem can be shown at. */
export type OfferRulesField = keyof OfferRulesValues;

const FIRST_RULE: PriceWindow = {
  id: 'rule-1',
  type: 'STEP',
  duration: 'PT0S',
  value: '1000',
  maxValue: '',
  steps: [1, 2, 3, 5, 10],
  clockEveryMinutes: '1',
  clockStopAt: '',
};

/** What a new auction's form starts with. Both visibilities are required and have no backend default. */
export const NEW_OFFER_RULES: OfferRulesValues = {
  mechanism: 'OPEN',
  offerVisibility: 'FULL',
  participantVisibility: 'ALIAS',
  rules: [FIRST_RULE],
};

// ---------- the list of price rules as it is edited

/** What a rule that stops being the last one runs for, until the person says otherwise. */
const LENGTH_OF_AN_EARLIER_RULE = 'PT30M';
const UNTIL_THE_CLOSE = 'PT0S';

/** Only the last rule runs until the close: every earlier one that has no length gets one. */
function withLastUntilTheClose(rules: PriceWindow[]): PriceWindow[] {
  const lastIndex = rules.length - 1;
  return rules.map((rule, index) => {
    if (index === lastIndex) return { ...rule, duration: UNTIL_THE_CLOSE };
    return rule.duration === UNTIL_THE_CLOSE
      ? { ...rule, duration: LENGTH_OF_AN_EARLIER_RULE }
      : rule;
  });
}

/** A new rule of steps at the end, under the given id. */
export function withRuleAdded(rules: readonly PriceWindow[], id: string): PriceWindow[] {
  return withLastUntilTheClose([...rules, { ...FIRST_RULE, id }]);
}

/** The rules without one of them. The only rule stays: an open auction needs one. */
export function withoutRule(rules: readonly PriceWindow[], id: string): PriceWindow[] {
  if (rules.length <= 1) return [...rules];
  return withLastUntilTheClose(rules.filter((rule) => rule.id !== id));
}

/** A rule moved one place up (-1) or down (1). */
export function withRuleMoved(
  rules: readonly PriceWindow[],
  index: number,
  direction: -1 | 1,
): PriceWindow[] {
  const target = index + direction;
  if (target < 0 || target >= rules.length) return [...rules];
  const moved = [...rules];
  [moved[index], moved[target]] = [moved[target]!, moved[index]!];
  return withLastUntilTheClose(moved);
}

export function withRuleChanged(
  rules: readonly PriceWindow[],
  id: string,
  change: Partial<PriceWindow>,
): PriceWindow[] {
  return rules.map((rule) => (rule.id === id ? { ...rule, ...change } : rule));
}

// ---------- reading

export function hasOfferRules(auction: Auction): boolean {
  return Boolean(auction.protocol);
}

/** A price rule as the auction reads it back: only what this screen shows of it. */
interface SavedPriceRule {
  id?: string | null;
  order?: number | null;
  type?: Record<string, string> | null;
  windowDuration?: string | null;
  value?: number | null;
  steps?: number[] | null;
  min?: number | null;
  max?: number | null;
}

const PROGRESSION = 'PRICE_PROGRESSION_POLICY';

const MOVE_OF_POLICY: Record<string, PriceMoveType> = {
  STEP_BASED_OFFER_PRICE_POLICY: 'STEP',
  FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'PERCENT',
  PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY: 'RANGE',
  CLOCK_BASED_PRICE_CHANGE_POLICY: 'CLOCK',
};

const typeNameOf = (policy: { type?: unknown }): string =>
  policy.type ? nameOf(policy.type as Record<string, string>) : '';

const textOf = (amount: number | null | undefined): string =>
  amount === null || amount === undefined ? '' : String(amount);

function priceWindowOf(rule: SavedPriceRule): PriceWindow {
  const type = MOVE_OF_POLICY[typeNameOf(rule)] ?? 'STEP';
  const isRange = type === 'RANGE';
  return {
    id: rule.id ?? `rule-${rule.order ?? 0}`,
    type,
    duration: rule.windowDuration ?? 'PT0S',
    // A range keeps its two ends as `min` and `max`.
    value: textOf(isRange ? rule.min : rule.value),
    maxValue: isRange ? textOf(rule.max) : '',
    steps: rule.steps ?? [],
    clockEveryMinutes: FIRST_RULE.clockEveryMinutes,
    clockStopAt: '',
  };
}

/** The saved price rules, in the order they run. */
export function savedPriceRulesOf(auction: Auction): PriceWindow[] {
  const progression = (auction.policies ?? []).find((policy) => typeNameOf(policy) === PROGRESSION);
  const rules = (
    (progression as { policies?: SavedPriceRule[] } | undefined)?.policies ?? []
  ).slice();
  rules.sort((one, other) => (one.order ?? 0) - (other.order ?? 0));
  return rules.map(priceWindowOf);
}

/** What the form is filled with: the saved offer rules, or what a new auction starts with. */
export function offerRulesValuesOf(auction: Auction): OfferRulesValues {
  const protocol = auction.protocol;
  if (!protocol) return NEW_OFFER_RULES;
  return {
    mechanism: nameOf(protocol.mechanism),
    offerVisibility: nameOf(protocol.offerVisibility),
    participantVisibility: nameOf(protocol.participantVisibility),
    rules: savedPriceRulesOf(auction),
  };
}

// ---------- the form's own rules

const minutesOf = (duration: string): number => {
  const parts = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!parts) return 0;
  return Number(parts[1] ?? 0) * 60 + Number(parts[2] ?? 0) + Number(parts[3] ?? 0) / 60;
};

/** What is wrong with the price rules of an open auction, or null. The first problem is said. */
export function priceRulesProblem(rules: readonly PriceWindow[]): string | null {
  if (rules.length === 0) return 'Add at least one price rule.';
  for (const [index, rule] of rules.entries()) {
    const label = `Rule ${index + 1}`;
    const value = parseFloat(rule.value);
    if (!(value > 0)) return `${label}: give a step or a percentage above zero.`;
    if (rule.type === 'RANGE' && !(parseFloat(rule.maxValue) > value)) {
      return `${label}: the upper end of the range must be above the lower end.`;
    }
    const isLast = index === rules.length - 1;
    if (!isLast && minutesOf(rule.duration) <= 0) {
      return `${label}: give it a length, or remove the rules after it.`;
    }
  }
  return null;
}

const protocolRules = {
  offerVisibility: z.enum(OFFER_VISIBILITIES),
  participantVisibility: z.enum(PARTICIPANT_VISIBILITIES),
  rules: z.array(z.custom<PriceWindow>()),
};

/** An open auction: the protocol and its price rules. */
export const openRules = z
  .object({ mechanism: z.literal('OPEN'), ...protocolRules })
  .superRefine((values, context) => {
    const problem = priceRulesProblem(values.rules);
    if (problem) context.addIssue({ code: 'custom', path: ['rules'], message: problem });
  });

/** A sealed auction: its own policy is T20-13's; the price rules of an open one are not held against it. */
export const sealedRules = z.object({ mechanism: z.literal('SEALED'), ...protocolRules });

/** A clocked auction: its format and clock rules are T20-12's. */
export const clockedRules = z.object({ mechanism: z.literal('CLOCKED'), ...protocolRules });

/** The first save: the protocol with the rules its mechanism takes. */
export const offerRulesRules = z.discriminatedUnion('mechanism', [
  openRules,
  sealedRules,
  clockedRules,
]);

/** A later change: the protocol alone. The rules are changed one by one. */
export const protocolOnlyRules = z.object({ mechanism: z.enum(MECHANISMS), ...protocolRules });

// ---------- sending

/** Only full offers ever show the other participants. */
export function showsOthers(offerVisibility: OfferVisibilityName): boolean {
  return offerVisibility === 'FULL';
}

/**
 * The protocol as it is sent. Without full offers nobody is shown to anybody, and the backend
 * takes `HIDDEN` only (`protocol.identityShownOnlyWithFullOffers`).
 */
export function protocolInputOf(values: OfferRulesValues): AuctionProtocolInput {
  return {
    mechanism: values.mechanism,
    offerVisibility: values.offerVisibility,
    participantVisibility: showsOthers(values.offerVisibility)
      ? values.participantVisibility
      : 'HIDDEN',
    // A clock's format and its settings come with T20-12.
  } as AuctionProtocolInput;
}

const POLICY_OF_MOVE = {
  STEP: 'STEP_BASED_OFFER_PRICE_POLICY',
  PERCENT: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
  RANGE: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
} as const;

function priceRuleInputOf(rule: PriceWindow, index: number, isLast: boolean): PriceRulePolicyInput {
  const placed = {
    // Every rule carries its place, 1, 2, 3 without a gap.
    order: index + 1,
    // Only the last rule runs until the close, which the backend writes as no time at all.
    windowDuration: isLast ? 'PT0S' : rule.duration,
  };
  const amount = parseFloat(rule.value);
  if (rule.type === 'RANGE') {
    return { type: POLICY_OF_MOVE.RANGE, ...placed, min: amount, max: parseFloat(rule.maxValue) };
  }
  if (rule.type === 'PERCENT') return { type: POLICY_OF_MOVE.PERCENT, ...placed, value: amount };
  return { type: POLICY_OF_MOVE.STEP, ...placed, value: amount, steps: rule.steps };
}

/** What the first save sends: the protocol with the rules its mechanism takes. */
export function offerRulesInputOf(values: OfferRulesValues): OfferRulesInput {
  const protocol = protocolInputOf(values);
  if (values.mechanism !== 'OPEN') return { protocol };
  const lastIndex = values.rules.length - 1;
  return {
    protocol,
    priceProgressionPolicy: {
      type: PROGRESSION,
      name: 'Price progression policy',
      policies: values.rules.map((rule, index) =>
        priceRuleInputOf(rule, index, index === lastIndex),
      ),
    },
  };
}

/** The protocol to send for a later change, or null when it is the saved one. It is sent whole. */
export function protocolChangeOf(
  saved: OfferRulesValues,
  values: OfferRulesValues,
): AuctionProtocolInput | null {
  const before = protocolInputOf(saved);
  const after = protocolInputOf(values);
  return JSON.stringify(before) === JSON.stringify(after) ? null : after;
}

// ---------- refusals

/** The refusals of a save that are about the price rules as a whole, each in the backend's sentence. */
const RULES_REFUSALS = [
  'price-progression-policy-malformed',
  'price-rule-policies-exceed-schedule',
  'policy-amount-too-precise',
];

const FIELD_OF_PROPERTY: Record<string, OfferRulesField> = {
  'protocol.mechanism': 'mechanism',
  'protocol.offerVisibility': 'offerVisibility',
  'protocol.participantVisibility': 'participantVisibility',
  'protocol.identityShownOnlyWithFullOffers': 'participantVisibility',
  offerRulesPolicyForMechanism: 'rules',
};

function fieldOfProperty(property: string | null): OfferRulesField | null {
  if (property === null) return null;
  if (property.startsWith('priceProgressionPolicy')) return 'rules';
  return FIELD_OF_PROPERTY[property] ?? null;
}

export interface FieldProblem {
  field: OfferRulesField;
  message: string;
}

/** What a refused save says at the form's fields, in the backend's sentences. Empty: it names none. */
export function fieldProblemsOf(error: unknown): FieldProblem[] {
  if (!isApiProblem(error)) return [];
  if (RULES_REFUSALS.includes(error.code)) return [{ field: 'rules', message: error.detail }];
  return error.violations.flatMap((violation) => {
    const field = fieldOfProperty(violation.field);
    return field ? [{ field, message: violation.message }] : [];
  });
}
