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

import {
  CLOCK_FORMATS,
  FIRST_CLOCK_RULE,
  THRESHOLD_ACTIONS,
  clockRuleInputOf,
  clockRulesProblem,
  responseTimeProblem,
  type ClockBasisName,
  type ClockFormatName,
  type ThresholdActionName,
} from './clock';
import { lengthWords, secondsOf, amountWith } from './rule-words';
import {
  NEW_SEALED_OFFERS,
  revisionsProblem,
  savedSealedOffersOf,
  sealedOfferInputOf,
  type SealedOfferValues,
} from './sealed';
import type { PriceMoveType, PriceWindow } from './types';

export { amountWith, durationOf, lengthWords } from './rule-words';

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

/** A sealed auction's own two values count for a sealed auction only, as a clock's do for a clock. */
export interface OfferRulesValues extends SealedOfferValues {
  mechanism: AuctionMechanismName;
  offerVisibility: OfferVisibilityName;
  /**
   * How the others are shown. It counts with full offers only; what was chosen is kept while
   * another offer visibility is tried, and `HIDDEN` is sent meanwhile.
   */
  participantVisibility: ParticipantVisibilityName;
  /** The price rules of an open auction, in the order they run. The last runs until the close. */
  rules: PriceWindow[];
  /** How a round of a clocked auction ends. It counts for a clocked auction only, as the next three do. */
  clockFormat: ClockFormatName;
  /** A first acceptance clock: what happens once the price reaches its threshold. */
  onThreshold: ThresholdActionName;
  /** A last remaining clock: how long each price can be confirmed, as the backend takes it ("PT1M"). */
  responseTime: string;
  /** The clock rules of a clocked auction, kept apart from an open auction's price rules. */
  clockRules: PriceWindow[];
}

/** The fields of the form a problem can be shown at. */
export type OfferRulesField = keyof OfferRulesValues;

/** What a new rule starts as: steps of 1,000, until the close. */
export const FIRST_RULE: PriceWindow = {
  id: 'rule-1',
  type: 'STEP',
  duration: 'PT0S',
  value: '1000',
  maxValue: '',
  steps: [1, 2, 3, 5, 10],
  clockEveryMinutes: '1',
  clockStopAt: '',
  guardMin: '',
  guardMax: '',
};

/** What a new auction's form starts with. Both visibilities are required and have no backend default. */
export const NEW_OFFER_RULES: OfferRulesValues = {
  mechanism: 'OPEN',
  offerVisibility: 'FULL',
  participantVisibility: 'ALIAS',
  rules: [FIRST_RULE],
  clockFormat: 'FIRST_ACCEPTANCE',
  onThreshold: 'HOLD',
  responseTime: 'PT1M',
  clockRules: [FIRST_CLOCK_RULE],
  ...NEW_SEALED_OFFERS,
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

/** A new rule at the end, under the given id: one of steps, or what `start` gives it. */
export function withRuleAdded(
  rules: readonly PriceWindow[],
  id: string,
  start: PriceWindow = FIRST_RULE,
): PriceWindow[] {
  return withLastUntilTheClose([...rules, { ...start, id }]);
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
  name?: string | null;
  order?: number | null;
  type?: Record<string, string> | null;
  windowDuration?: string | null;
  value?: number | null;
  steps?: number[] | null;
  min?: number | null;
  max?: number | null;
  jumpGuard?: { min?: number | null; max?: number | null } | null;
  /** A clock rule's own: what it moves by, its tick and where it stops. */
  basis?: string | Record<string, string> | null;
  duration?: string | null;
  thresholdPrice?: number | null;
}

export const PROGRESSION = 'PRICE_PROGRESSION_POLICY';

/** The name a price progression is sent under: a clock's rules, or an open auction's. */
export const progressionNameOf = (isClock: boolean): string =>
  isClock ? 'Clock' : 'Price progression policy';

/** A mechanism as it is said of an auction: "Does not apply to an open auction". */
export const AUCTION_OF: Record<AuctionMechanismName, string> = {
  OPEN: 'an open auction',
  SEALED: 'a sealed auction',
  CLOCKED: 'a clocked auction',
};

const MOVE_OF_POLICY: Record<string, PriceMoveType> = {
  STEP_BASED_OFFER_PRICE_POLICY: 'STEP',
  FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'PERCENT',
  PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY: 'RANGE',
  CLOCK_BASED_PRICE_CHANGE_POLICY: 'CLOCK',
};

export const typeNameOf = (policy: { type?: unknown }): string =>
  policy.type ? nameOf(policy.type as Record<string, string>) : '';

const textOf = (amount: number | null | undefined): string =>
  amount === null || amount === undefined ? '' : String(amount);

/** A clock rule's basis: the backend reads it back as the name alone. */
function basisOf(rule: SavedPriceRule): ClockBasisName {
  const basis = typeof rule.basis === 'string' ? rule.basis : rule.basis ? nameOf(rule.basis) : '';
  return basis === 'PERCENTAGE_BASED' ? 'PERCENTAGE_BASED' : 'AMOUNT_BASED';
}

function clockRuleOf(rule: SavedPriceRule): PriceWindow {
  const tick = rule.duration ?? 'PT0S';
  return {
    ...FIRST_CLOCK_RULE,
    id: rule.id ?? `rule-${rule.order ?? 0}`,
    name: rule.name ?? undefined,
    duration: rule.windowDuration ?? 'PT0S',
    value: textOf(rule.value),
    clockBasis: basisOf(rule),
    clockTick: tick,
    // The old summary reads the tick in whole minutes.
    clockEveryMinutes: String(Math.max(1, Math.round(secondsOf(tick) / 60))),
    clockStopAt: textOf(rule.thresholdPrice),
  };
}

function priceWindowOf(rule: SavedPriceRule): PriceWindow {
  const type = MOVE_OF_POLICY[typeNameOf(rule)] ?? 'STEP';
  if (type === 'CLOCK') return clockRuleOf(rule);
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
    guardMin: textOf(rule.jumpGuard?.min),
    guardMax: textOf(rule.jumpGuard?.max),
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
  const saved = savedPriceRulesOf(auction);
  const clockRules = saved.filter((rule) => rule.type === 'CLOCK');
  const priceRules = saved.filter((rule) => rule.type !== 'CLOCK');
  return {
    mechanism: nameOf(protocol.mechanism),
    offerVisibility: nameOf(protocol.offerVisibility),
    participantVisibility: nameOf(protocol.participantVisibility),
    rules: priceRules.length > 0 ? priceRules : NEW_OFFER_RULES.rules,
    ...clockSettingsOf(protocol),
    clockRules: clockRules.length > 0 ? clockRules : NEW_OFFER_RULES.clockRules,
    ...sealedValuesOf(auction),
  };
}

/** The saved sealed offer policy's two values, or what a new form starts with. */
function sealedValuesOf(auction: Auction): SealedOfferValues {
  const saved = savedSealedOffersOf(auction);
  if (!saved) return NEW_SEALED_OFFERS;
  return { revisions: saved.revisions, improvingOnly: saved.improvingOnly };
}

/** The settings a saved clock holds; what it does not hold is what a new form starts with. */
function clockSettingsOf(
  protocol: NonNullable<Auction['protocol']>,
): Pick<OfferRulesValues, 'clockFormat' | 'onThreshold' | 'responseTime'> {
  const held = protocol as {
    format?: Record<string, string> | null;
    onThreshold?: Record<string, string> | null;
    responseTime?: string | null;
  };
  const format: string = held.format ? nameOf(held.format) : '';
  const onThreshold: string = held.onThreshold ? nameOf(held.onThreshold) : '';
  return {
    clockFormat: CLOCK_FORMATS.find((one) => one === format) ?? NEW_OFFER_RULES.clockFormat,
    onThreshold:
      THRESHOLD_ACTIONS.find((one) => one === onThreshold) ?? NEW_OFFER_RULES.onThreshold,
    responseTime: held.responseTime ?? NEW_OFFER_RULES.responseTime,
  };
}

// ---------- the form's own rules

/** How long a rule runs, in minutes. The last one, which runs until the close, has none. */
export function ruleMinutes(rule: PriceWindow): number {
  return secondsOf(rule.duration) / 60;
}

/** A percentage rule has a jump guard when either of its two amounts is given. */
function hasGuard(rule: PriceWindow): boolean {
  return rule.type !== 'STEP' && Boolean(rule.guardMin || rule.guardMax);
}

/**
 * What is wrong with a jump guard, in the backend's own sentences where it has one: a fixed
 * percentage needs the largest move, a percentage range both.
 */
function jumpGuardProblem(rule: PriceWindow): string | null {
  if (!hasGuard(rule)) return null;
  if (!rule.guardMax) return 'Jump guard max is required.';
  if (rule.type === 'RANGE' && !rule.guardMin) {
    return 'Jump guard min is required for a percentage range.';
  }
  const max = parseFloat(rule.guardMax);
  const min = rule.guardMin ? parseFloat(rule.guardMin) : null;
  if (!(max > 0) || (min !== null && !(min > 0))) return 'Jump guard amounts must be above zero.';
  if (min !== null && max < min) return 'Jump guard max must not be less than min.';
  return null;
}

/** What is wrong with one rule, without its place in the list. */
export function priceRuleProblem(rule: PriceWindow, isLast: boolean): string | null {
  const value = parseFloat(rule.value);
  if (!(value > 0)) return 'give a step or a percentage above zero.';
  if (rule.type === 'STEP' && rule.steps.length === 0) {
    return 'allow at least one multiple of the step.';
  }
  if (rule.type === 'RANGE' && !(parseFloat(rule.maxValue) > value)) {
    return 'the upper end of the range must be above the lower end.';
  }
  const guardProblem = jumpGuardProblem(rule);
  if (guardProblem) return guardProblem;
  if (!isLast && ruleMinutes(rule) <= 0) return 'give it a length, or remove the rules after it.';
  return null;
}

/** What is wrong with the price rules of an open auction, or null. The first problem is said. */
export function priceRulesProblem(rules: readonly PriceWindow[]): string | null {
  if (rules.length === 0) return 'Add at least one price rule.';
  for (const [index, rule] of rules.entries()) {
    const problem = priceRuleProblem(rule, index === rules.length - 1);
    if (problem) return `Rule ${index + 1}: ${problem}`;
  }
  return null;
}

// ---------- a rule in words

/** "1, 2 or 5 steps" */
function multiplesInWords(steps: readonly number[]): string {
  const sorted = [...steps].sort((one, other) => one - other);
  const last = sorted.pop();
  if (last === undefined) return 'no steps';
  const unit = sorted.length === 0 && last === 1 ? 'step' : 'steps';
  return sorted.length === 0 ? `${last} ${unit}` : `${sorted.join(', ')} or ${last} ${unit}`;
}

function guardInWords(rule: PriceWindow, symbol: string): string {
  if (!hasGuard(rule)) return '';
  if (!rule.guardMin) return `, at most ${amountWith(symbol, rule.guardMax ?? '')}`;
  return `, between ${amountWith(symbol, rule.guardMin)} and ${amountWith(symbol, rule.guardMax ?? '')}`;
}

function moveInWords(rule: PriceWindow, symbol: string): string {
  if (rule.type === 'STEP') {
    return `Steps of ${amountWith(symbol, rule.value)} (${multiplesInWords(rule.steps)})`;
  }
  const percentage =
    rule.type === 'RANGE' ? `${rule.value || 0}% to ${rule.maxValue || 0}%` : `${rule.value || 0}%`;
  return `${percentage} per offer${guardInWords(rule, symbol)}`;
}

/** One rule in a line: "Steps of ₹1,000 (1, 2 or 5 steps), for 30 minutes". */
export function priceRuleSummary(rule: PriceWindow, symbol: string, isLast: boolean): string {
  const length = isLast ? 'until the close' : `for ${lengthWords(ruleMinutes(rule))}`;
  return `${moveInWords(rule, symbol)}, ${length}`;
}

const protocolRules = {
  offerVisibility: z.enum(OFFER_VISIBILITIES),
  participantVisibility: z.enum(PARTICIPANT_VISIBILITIES),
  rules: z.array(z.custom<PriceWindow>()),
  clockFormat: z.enum(CLOCK_FORMATS),
  onThreshold: z.enum(THRESHOLD_ACTIONS),
  responseTime: z.string(),
  clockRules: z.array(z.custom<PriceWindow>()),
  revisions: z.string(),
  improvingOnly: z.boolean(),
};

/** A last remaining clock needs a response time the backend takes; no other auction has one. */
function responseTimeProblemOf(values: {
  mechanism: AuctionMechanismName;
  clockFormat: ClockFormatName;
  responseTime: string;
}): string | null {
  if (values.mechanism !== 'CLOCKED' || values.clockFormat !== 'LAST_REMAINING') return null;
  return responseTimeProblem(values.responseTime);
}

/** An open auction: the protocol and its price rules. */
export const openRules = z
  .object({ mechanism: z.literal('OPEN'), ...protocolRules })
  .superRefine((values, context) => {
    const problem = priceRulesProblem(values.rules);
    if (problem) context.addIssue({ code: 'custom', path: ['rules'], message: problem });
  });

/** A sealed auction: the protocol and its sealed offer policy. No price rules are held against it. */
export const sealedRules = z
  .object({ mechanism: z.literal('SEALED'), ...protocolRules })
  .superRefine((values, context) => {
    const problem = revisionsProblem(values.revisions);
    if (problem) context.addIssue({ code: 'custom', path: ['revisions'], message: problem });
  });

/** A clocked auction: the protocol with the format's setting, and its clock rules. */
export const clockedRules = z
  .object({ mechanism: z.literal('CLOCKED'), ...protocolRules })
  .superRefine((values, context) => {
    const late = responseTimeProblemOf(values);
    if (late) context.addIssue({ code: 'custom', path: ['responseTime'], message: late });
    const problem = clockRulesProblem(values.clockRules);
    if (problem) context.addIssue({ code: 'custom', path: ['clockRules'], message: problem });
  });

/** The first save: the protocol with the rules its mechanism takes. */
export const offerRulesRules = z.discriminatedUnion('mechanism', [
  openRules,
  sealedRules,
  clockedRules,
]);

/** A later change: the protocol alone. The rules are changed one by one. */
export const protocolOnlyRules = z
  .object({ mechanism: z.enum(MECHANISMS), ...protocolRules })
  .superRefine((values, context) => {
    const late = responseTimeProblemOf(values);
    if (late) context.addIssue({ code: 'custom', path: ['responseTime'], message: late });
  });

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
  const seen = {
    offerVisibility: values.offerVisibility,
    participantVisibility: showsOthers(values.offerVisibility)
      ? values.participantVisibility
      : ('HIDDEN' as const),
  };
  if (values.mechanism !== 'CLOCKED') return { mechanism: values.mechanism, ...seen };
  // Each format takes its own setting, and the backend refuses the other's.
  if (values.clockFormat === 'FIRST_ACCEPTANCE') {
    return {
      mechanism: 'CLOCKED',
      format: 'FIRST_ACCEPTANCE',
      onThreshold: values.onThreshold,
      ...seen,
    };
  }
  return {
    mechanism: 'CLOCKED',
    format: 'LAST_REMAINING',
    responseTime: values.responseTime,
    ...seen,
  };
}

const POLICY_OF_MOVE = {
  STEP: 'STEP_BASED_OFFER_PRICE_POLICY',
  PERCENT: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
  RANGE: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
} as const;

/** The jump guard of a percentage rule as it is sent, or nothing when the rule has none. */
function jumpGuardInputOf(rule: PriceWindow): { jumpGuard?: { min?: number; max: number } } {
  if (!hasGuard(rule)) return {};
  const max = parseFloat(rule.guardMax ?? '');
  if (!rule.guardMin) return { jumpGuard: { max } };
  return { jumpGuard: { min: parseFloat(rule.guardMin), max } };
}

export function priceRuleInputOf(
  rule: PriceWindow,
  index: number,
  isLast: boolean,
): PriceRulePolicyInput {
  const placed = {
    // Every rule carries its place, 1, 2, 3 without a gap.
    order: index + 1,
    // Only the last rule runs until the close, which the backend writes as no time at all.
    windowDuration: isLast ? 'PT0S' : rule.duration,
  };
  const amount = parseFloat(rule.value);
  if (rule.type === 'RANGE') {
    return {
      type: POLICY_OF_MOVE.RANGE,
      ...placed,
      min: amount,
      max: parseFloat(rule.maxValue),
      ...jumpGuardInputOf(rule),
    };
  }
  if (rule.type === 'PERCENT') {
    return { type: POLICY_OF_MOVE.PERCENT, ...placed, value: amount, ...jumpGuardInputOf(rule) };
  }
  return { type: POLICY_OF_MOVE.STEP, ...placed, value: amount, steps: rule.steps };
}

/** What the first save sends: the protocol with the rules its mechanism takes. */
export function offerRulesInputOf(values: OfferRulesValues): OfferRulesInput {
  const protocol = protocolInputOf(values);
  if (values.mechanism === 'CLOCKED') {
    const lastClockRule = values.clockRules.length - 1;
    return {
      protocol,
      priceProgressionPolicy: {
        type: PROGRESSION,
        name: progressionNameOf(true),
        policies: values.clockRules.map((rule, index) =>
          clockRuleInputOf(rule, index, index === lastClockRule),
        ),
      },
    };
  }
  if (values.mechanism === 'SEALED') {
    return { protocol, sealedOfferPolicy: sealedOfferInputOf(values) };
  }
  const lastIndex = values.rules.length - 1;
  return {
    protocol,
    priceProgressionPolicy: {
      type: PROGRESSION,
      name: progressionNameOf(false),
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
export const RULES_REFUSALS = [
  'price-progression-policy-malformed',
  'price-rule-policies-exceed-schedule',
  'policy-amount-too-precise',
];

const FIELD_OF_PROPERTY: Record<string, OfferRulesField> = {
  'protocol.mechanism': 'mechanism',
  'protocol.format': 'clockFormat',
  'protocol.onThreshold': 'onThreshold',
  'protocol.thresholdActionOfFirstAcceptance': 'onThreshold',
  'protocol.responseTime': 'responseTime',
  'protocol.responseTimeOfLastRemaining': 'responseTime',
  'protocol.responseTimeAtLeastFifteenSeconds': 'responseTime',
  'protocol.offerVisibility': 'offerVisibility',
  'protocol.participantVisibility': 'participantVisibility',
  'protocol.identityShownOnlyWithFullOffers': 'participantVisibility',
  // A sealed auction's two values are shown in one row.
  'sealedOfferPolicy.revisions': 'revisions',
  'sealedOfferPolicy.improvingOnly': 'revisions',
};

/** The rules a mechanism takes are shown in their own row: each mechanism's apart from the others'. */
function rulesFieldOf(mechanism: AuctionMechanismName): OfferRulesField {
  if (mechanism === 'CLOCKED') return 'clockRules';
  return mechanism === 'SEALED' ? 'revisions' : 'rules';
}

function fieldOfProperty(
  property: string | null,
  rulesField: OfferRulesField,
): OfferRulesField | null {
  if (property === null) return null;
  if (property.startsWith('priceProgressionPolicy')) return rulesField;
  if (property === 'offerRulesPolicyForMechanism') return rulesField;
  return FIELD_OF_PROPERTY[property] ?? null;
}

export interface FieldProblem {
  field: OfferRulesField;
  message: string;
}

/**
 * What a refused save says at the form's fields, in the backend's sentences. Empty: it names
 * none. `mechanism` is the one that was sent: it says which rules a refusal about them means.
 */
export function fieldProblemsOf(
  error: unknown,
  mechanism: AuctionMechanismName = 'OPEN',
): FieldProblem[] {
  if (!isApiProblem(error)) return [];
  const rulesField = rulesFieldOf(mechanism);
  if (RULES_REFUSALS.includes(error.code)) return [{ field: rulesField, message: error.detail }];
  return error.violations.flatMap((violation) => {
    const field = fieldOfProperty(violation.field, rulesField);
    return field ? [{ field, message: violation.message }] : [];
  });
}
