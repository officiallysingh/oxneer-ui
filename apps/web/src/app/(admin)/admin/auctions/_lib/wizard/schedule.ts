/**
 * The Schedule screen's form (setup.md, "Screen 3: Schedule and closing"): when the auction
 * starts and how it ends, and the soft close an open auction's first schedule may carry.
 *
 * The form's times are wall-clock times of the auction's own zone (`settings.timeZone`), as the
 * date-time fields hold them: "2027-12-20T10:00". They are sent with that zone's offset, and a
 * saved time is shown on that zone's clock whatever zone the answer is written in.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type RescheduleInput,
  type ScheduleEndModeName,
  type ScheduleInput,
  type SoftCloseInput,
  type SoftClosePolicyInput,
  type SoftCloseReferenceName,
} from '@oxneer/api';
import { z } from 'zod';

import { policyRefusalOf, type PolicyRefusals } from './policy-refusals';
import { durationOf, secondsOf, wholeNumberOf } from './rule-words';
import { savedMechanismOf } from './saved-price-rules';
import { dateToZonedInput, zonedInputToDate, zonedInputToOffsetIso } from './zonedTime';

export const SOFT_CLOSE_POLICY = 'SOFT_CLOSE_POLICY' as const;
export const END_MODES: readonly ScheduleEndModeName[] = ['DURATION', 'TIME_RANGE'];
export const SOFT_CLOSE_REFERENCES: readonly SoftCloseReferenceName[] = [
  'FROM_AUCTION_END_TIME',
  'FROM_LATEST_OFFER_TIME',
];

// A draft's zone is set with its basics. This one only stands in where an answer carries none.
const ZONE_WHEN_NONE_IS_READ = 'UTC';
const MINUTE = 60_000;

export interface ScheduleValues {
  /** "2027-12-20T10:00" on the auction's clock; empty until it is chosen. */
  startTime: string;
  endMode: ScheduleEndModeName;
  /** How long offers are taken, as the backend takes it: "PT2H". Used when it runs for a set time. */
  duration: string;
  /** The end on the auction's clock. Used when it ends at a set time. */
  endTime: string;
  softClose: boolean;
  softCloseReference: SoftCloseReferenceName;
  /** Whole minutes a late offer adds. */
  softCloseMinutes: string;
  /** How many times at most a late offer extends the auction; empty for no limit. */
  softCloseLimit: string;
}

export type ScheduleField = keyof ScheduleValues;

/** What a soft close is made of, as its fields hold it: in the form, and in its own editor. */
export type SoftCloseFieldValues = Pick<
  ScheduleValues,
  'softCloseReference' | 'softCloseMinutes' | 'softCloseLimit'
>;

export const NEW_SCHEDULE: ScheduleValues = {
  startTime: '',
  endMode: 'DURATION',
  duration: 'PT2H',
  endTime: '',
  softClose: false,
  softCloseReference: 'FROM_AUCTION_END_TIME',
  softCloseMinutes: '2',
  softCloseLimit: '',
};

// ---------- reading

export const isScheduled = (auction: Auction): boolean => Boolean(auction.schedule);

/** The zone the auction's times are entered and shown in. */
export const zoneOfAuction = (auction: Auction): string =>
  auction.settings?.timeZone || ZONE_WHEN_NONE_IS_READ;

/** Whether a soft close can be set: only an open auction takes one, once its offer rules are set. */
export type SoftCloseOffer = 'offered' | 'needs-offer-rules' | 'not-for-mechanism';

export function softCloseOfferOf(auction: Auction): SoftCloseOffer {
  const mechanism = savedMechanismOf(auction);
  if (mechanism === null) return 'needs-offer-rules';
  return mechanism === 'OPEN' ? 'offered' : 'not-for-mechanism';
}

/** A soft close in the screen's terms. `limit` null: late offers extend without a limit. */
export interface SoftClose {
  reference: SoftCloseReferenceName;
  minutes: number;
  limit: number | null;
}

export interface SavedSoftClose extends SoftClose {
  id: string;
}

/** The soft close policy as an auction reads it back, among its policies. */
interface HeldSoftClosePolicy {
  id?: string | null;
  type?: Record<string, string> | null;
  reference?: Record<string, string> | null;
  duration?: string | null;
  limit?: number | null;
}

export function savedSoftCloseOf(auction: Auction): SavedSoftClose | null {
  const policies = (auction.policies ?? []) as HeldSoftClosePolicy[];
  const held = policies.find((policy) => policy.type && nameOf(policy.type) === SOFT_CLOSE_POLICY);
  if (!held?.id) return null;

  const reference = held.reference ? nameOf(held.reference) : '';
  return {
    id: held.id,
    reference: SOFT_CLOSE_REFERENCES.find((one) => one === reference) ?? 'FROM_AUCTION_END_TIME',
    minutes: secondsOf(held.duration ?? '') / 60,
    // The backend reads "no limit" back as 0.
    limit: held.limit && held.limit > 0 ? held.limit : null,
  };
}

/** The fields of a soft close: a saved one's, or a new one's. */
export function softCloseFieldsOf(softClose: SoftClose | null): SoftCloseFieldValues {
  if (!softClose) {
    const { softCloseReference, softCloseMinutes, softCloseLimit } = NEW_SCHEDULE;
    return { softCloseReference, softCloseMinutes, softCloseLimit };
  }
  return {
    softCloseReference: softClose.reference,
    softCloseMinutes: String(softClose.minutes),
    softCloseLimit: softClose.limit === null ? '' : String(softClose.limit),
  };
}

function softCloseValuesOf(auction: Auction): Partial<ScheduleValues> {
  const saved = savedSoftCloseOf(auction);
  return saved ? { softClose: true, ...softCloseFieldsOf(saved) } : {};
}

/** A length of whole minutes as the backend takes it. */
function durationOfMinutes(minutes: number): string {
  return durationOf(String(Math.floor(minutes / 60)), String(minutes % 60));
}

/** The form of an auction: its saved schedule, or a new one. */
export function scheduleValuesOf(auction: Auction): ScheduleValues {
  const { schedule } = auction;
  if (!schedule) return NEW_SCHEDULE;

  const zone = zoneOfAuction(auction);
  const start = new Date(schedule.startTime);
  const end = new Date(schedule.endTime);
  const endMode: string = nameOf(schedule.endMode);
  return {
    ...NEW_SCHEDULE,
    startTime: dateToZonedInput(start, zone),
    endMode: END_MODES.find((mode) => mode === endMode) ?? 'DURATION',
    // The schedule reads back no duration: it is the time between its start and its end.
    duration: durationOfMinutes(Math.round((end.getTime() - start.getTime()) / MINUTE)),
    endTime: dateToZonedInput(end, zone),
    ...softCloseValuesOf(auction),
  };
}

// ---------- checking

const START_NEEDED = 'Set when the auction starts.';
const START_IN_THE_PAST = 'The start must be in the future.';
// The backend's own sentences, so a check here and a refusal there read the same.
const DURATION_NEEDED = 'The offer period must be longer than 0';
const END_NEEDED = 'Set the end date and time';
const END_NOT_AFTER_START = 'Auction end time must be after start time';
const SOFT_CLOSE_TOO_SHORT = 'A soft close must add at least 1 minute';
const LIMIT_NEEDED = 'Give how many times at most, 1 or more, or leave it empty for no limit.';

/** An empty limit means none. */
const isLimited = (values: SoftCloseFieldValues): boolean => values.softCloseLimit.trim() !== '';

type Problem = [field: ScheduleField, message: string];

function startProblemOf(values: ScheduleValues, zone: string, now: Date): Problem | null {
  const start = zonedInputToDate(values.startTime, zone);
  if (!start) return ['startTime', START_NEEDED];
  return start.getTime() > now.getTime() ? null : ['startTime', START_IN_THE_PAST];
}

function endProblemOf(values: ScheduleValues, zone: string): Problem | null {
  if (values.endMode === 'DURATION') {
    return secondsOf(values.duration) > 0 ? null : ['duration', DURATION_NEEDED];
  }
  const end = zonedInputToDate(values.endTime, zone);
  if (!end) return ['endTime', END_NEEDED];
  const start = zonedInputToDate(values.startTime, zone);
  if (start && end.getTime() <= start.getTime()) return ['endTime', END_NOT_AFTER_START];
  return null;
}

function softCloseProblemsOf(values: SoftCloseFieldValues): Problem[] {
  const problems: Problem[] = [];
  if ((wholeNumberOf(values.softCloseMinutes) ?? 0) < 1) {
    problems.push(['softCloseMinutes', SOFT_CLOSE_TOO_SHORT]);
  }
  if (isLimited(values) && (wholeNumberOf(values.softCloseLimit) ?? 0) < 1) {
    problems.push(['softCloseLimit', LIMIT_NEEDED]);
  }
  return problems;
}

/** What is wrong with a soft close edited on its own, each problem at its field. Empty: nothing. */
export function softCloseFieldProblemsOf(
  values: SoftCloseFieldValues,
): Partial<Record<keyof SoftCloseFieldValues, string>> {
  return Object.fromEntries(softCloseProblemsOf(values));
}

export interface ScheduleRulesFor {
  /** The auction's zone: the form's times are on its clock. */
  zone: string;
  /** Whether the soft close is part of this save: the first one of an open auction. */
  takesSoftClose: boolean;
  now?: () => Date;
}

/** The rules a schedule is checked by before it is sent. */
export function scheduleRules({ zone, takesSoftClose, now = () => new Date() }: ScheduleRulesFor) {
  return z
    .object({
      startTime: z.string(),
      endMode: z.enum(['DURATION', 'TIME_RANGE']),
      duration: z.string(),
      endTime: z.string(),
      softClose: z.boolean(),
      softCloseReference: z.enum(['FROM_AUCTION_END_TIME', 'FROM_LATEST_OFFER_TIME']),
      softCloseMinutes: z.string(),
      softCloseLimit: z.string(),
    })
    .superRefine((values, context) => {
      const problems = [
        startProblemOf(values, zone, now()),
        endProblemOf(values, zone),
        ...(takesSoftClose && values.softClose ? softCloseProblemsOf(values) : []),
      ];
      for (const problem of problems) {
        if (problem) context.addIssue({ code: 'custom', path: [problem[0]], message: problem[1] });
      }
    });
}

// ---------- sending

type EndInput = Pick<ScheduleInput, 'endMode' | 'offerDuration' | 'endTime'>;

function endInputOf(values: ScheduleValues, zone: string): EndInput {
  if (values.endMode === 'DURATION') return { endMode: 'DURATION', offerDuration: values.duration };
  return { endMode: 'TIME_RANGE', endTime: zonedInputToOffsetIso(values.endTime, zone) };
}

/** What both ways of sending a soft close share: from where it extends, by how long, how often. */
function softCloseTermsOf(values: SoftCloseFieldValues) {
  const limit = isLimited(values) ? { limit: Number(values.softCloseLimit) } : {};
  return {
    reference: values.softCloseReference,
    duration: `PT${Number(values.softCloseMinutes)}M`,
    ...limit,
  };
}

const softCloseInputOf = (values: SoftCloseFieldValues): SoftCloseInput => softCloseTermsOf(values);

/** A soft close as the policy it is from the first save on: sent whole when it is added or changed. */
export function softClosePolicyInputOf(values: SoftCloseFieldValues): SoftClosePolicyInput {
  return { type: SOFT_CLOSE_POLICY, ...softCloseTermsOf(values) };
}

/** The soft close to ask the platform's description of, or null while the form finds it wrong. */
export function softCloseToDescribe(values: SoftCloseFieldValues): SoftClosePolicyInput | null {
  const isSound = Object.keys(softCloseFieldProblemsOf(values)).length === 0;
  return isSound ? softClosePolicyInputOf(values) : null;
}

/** The first save: the whole schedule, with the soft close where the auction takes one. */
export function scheduleInputOf(
  values: ScheduleValues,
  zone: string,
  takesSoftClose: boolean,
): ScheduleInput {
  const softClose =
    takesSoftClose && values.softClose ? { softClose: softCloseInputOf(values) } : {};
  return {
    startTime: zonedInputToOffsetIso(values.startTime, zone) ?? '',
    ...endInputOf(values, zone),
    ...softClose,
  };
}

/**
 * A reschedule: only what differs from the saved schedule, or null when nothing does. A changed
 * end mode goes with its own field. The soft close is never part of it: it is a policy by then.
 */
export function rescheduleInputOf(
  saved: ScheduleValues,
  values: ScheduleValues,
  zone: string,
): RescheduleInput | null {
  const change: RescheduleInput = {};
  if (values.startTime !== saved.startTime) {
    change.startTime = zonedInputToOffsetIso(values.startTime, zone);
  }
  if (values.endMode !== saved.endMode) {
    Object.assign(change, endInputOf(values, zone));
  } else if (values.endMode === 'DURATION' && values.duration !== saved.duration) {
    change.offerDuration = values.duration;
  } else if (values.endMode === 'TIME_RANGE' && values.endTime !== saved.endTime) {
    change.endTime = zonedInputToOffsetIso(values.endTime, zone);
  }
  return Object.keys(change).length > 0 ? change : null;
}

// ---------- what the form comes to

/** When offers stop being taken, by the form as it stands. Null while it cannot be said. */
export function closeOf(values: ScheduleValues, zone: string): Date | null {
  if (values.endMode === 'TIME_RANGE') return zonedInputToDate(values.endTime, zone);
  const start = zonedInputToDate(values.startTime, zone);
  const seconds = secondsOf(values.duration);
  return start && seconds > 0 ? new Date(start.getTime() + seconds * 1000) : null;
}

/**
 * The form with another end mode. The field that now counts starts from what the other one came
 * to, so a change of the mode alone leaves the auction closing when it did.
 */
export function withEndMode(
  values: ScheduleValues,
  endMode: ScheduleEndModeName,
  zone: string,
): ScheduleValues {
  const start = zonedInputToDate(values.startTime, zone);
  const close = closeOf(values, zone);
  if (!start || !close || close.getTime() <= start.getTime()) return { ...values, endMode };
  if (endMode === 'TIME_RANGE') {
    return { ...values, endMode, endTime: dateToZonedInput(close, zone) };
  }
  const minutes = Math.round((close.getTime() - start.getTime()) / MINUTE);
  return { ...values, endMode, duration: durationOfMinutes(minutes) };
}

/** The soft close its fields come to, or null while they are not filled in. */
export function softCloseOfFields(values: SoftCloseFieldValues): SoftClose | null {
  if (softCloseProblemsOf(values).length > 0) return null;
  return {
    reference: values.softCloseReference,
    minutes: Number(values.softCloseMinutes),
    limit: isLimited(values) ? Number(values.softCloseLimit) : null,
  };
}

/** The form's soft close, when it is switched on and filled in. */
export const softCloseOf = (values: ScheduleValues): SoftClose | null =>
  values.softClose ? softCloseOfFields(values) : null;

/**
 * The latest a close can come to when every allowed late offer adds its whole time, as the
 * backend works out `latestPossibleClose`. Null without a limit: there is no such time.
 */
export function latestCloseAfter(close: Date, softClose: SoftClose): Date | null {
  if (softClose.limit === null) return null;
  return new Date(close.getTime() + softClose.minutes * softClose.limit * MINUTE);
}

/** The latest the form's auction can close. Null without a soft close with a limit. */
export function latestCloseOf(values: ScheduleValues, zone: string): Date | null {
  const softClose = softCloseOf(values);
  const close = closeOf(values, zone);
  return softClose && close ? latestCloseAfter(close, softClose) : null;
}

const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

function limitWords(limit: number | null): string {
  if (limit === null) return 'with no limit';
  return limit === 1 ? 'once at most' : `up to ${limit} times`;
}

/** "Each late offer extends the auction by 2 minutes from the end time, up to 5 times" */
export function softCloseSummary({ reference, minutes, limit }: SoftClose): string {
  const from = reference === 'FROM_AUCTION_END_TIME' ? 'the end time' : 'the time of that offer';
  return `Each late offer extends the auction by ${counted(minutes, 'minute')} from ${from}, ${limitWords(limit)}`;
}

// ---------- a refused change of the saved soft close

const SOFT_CLOSE_POLICY_REFUSALS: PolicyRefusals = {
  codes: ['policy-not-for-mechanism', 'soft-close-needs-offer-rules', 'policy-already-exists'],
  // The policy calls name the properties without the schedule's `softClose.` before them.
  labelOfProperty: {
    reference: 'Extends',
    duration: 'By',
    extensionAtLeastAMinute: 'By',
    limit: 'At most',
  },
};

/** What a refused change of the saved soft close says, or null when it is not about it. */
export const softCloseRefusalOf = (error: unknown): string | null =>
  policyRefusalOf(error, SOFT_CLOSE_POLICY_REFUSALS);

// ---------- a refused save

const FIELD_OF_PROPERTY: Record<string, ScheduleField> = {
  startTime: 'startTime',
  endTime: 'endTime',
  offerDuration: 'duration',
  endMode: 'endMode',
  'softClose.reference': 'softCloseReference',
  'softClose.duration': 'softCloseMinutes',
  'softClose.extensionAtLeastAMinute': 'softCloseMinutes',
  'softClose.limit': 'softCloseLimit',
};

const SOFT_CLOSE_REFUSALS = [
  'soft-close-needs-offer-rules',
  'policy-not-for-mechanism',
  'soft-close-already-set',
];

/** The field a refusal by its code is about, for a schedule that ends this way. */
function fieldOfCode(code: string, endMode: ScheduleEndModeName): ScheduleField | null {
  const endField = endMode === 'DURATION' ? 'duration' : 'endTime';
  if (code === 'schedule-needs-duration') return 'duration';
  if (code === 'schedule-needs-end-time' || code === 'schedule-end-not-after-start')
    return 'endTime';
  if (code === 'schedule-shorter-than-price-rule-policies') return endField;
  return SOFT_CLOSE_REFUSALS.includes(code) ? 'softClose' : null;
}

export interface ScheduleProblem {
  field: ScheduleField;
  message: string;
}

/**
 * What a refused save says at the form's fields, in the backend's sentences. Empty: it names
 * none. `endMode` is the one that was sent: it says where a refusal about the length belongs.
 */
export function scheduleProblemsOf(
  error: unknown,
  endMode: ScheduleEndModeName,
): ScheduleProblem[] {
  if (!isApiProblem(error)) return [];
  const byCode = fieldOfCode(error.code, endMode);
  if (byCode) return [{ field: byCode, message: error.detail }];
  return error.violations.flatMap((violation) => {
    const field = violation.field ? FIELD_OF_PROPERTY[violation.field] : undefined;
    return field ? [{ field, message: violation.message }] : [];
  });
}
