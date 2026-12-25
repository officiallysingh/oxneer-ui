/**
 * Setup screen 4, Participation: a minimum number of participants, the steps before the auction
 * and when participants are reminded (setup.md, "Screen 4: Participation"). Everything is
 * optional. The first save sends the phase whole; from then on the minimum is a policy changed on
 * its own, a step is changed on its own, and the reminder leads are the screen's own setting.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type MinimumParticipantsPolicyInput,
  type PreAuctionRulesChange,
  type PreAuctionRulesInput,
} from '@oxneer/api';
import { z } from 'zod';

import { policyRefusalOf, type PolicyRefusals } from './policy-refusals';
import { secondsOf, timeWords, wholeNumberOf } from './rule-words';
import { stepInputOf, type StepDraft } from './workflow-steps';

export const MINIMUM_PARTICIPANTS_POLICY = 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY' as const;
const PARTICIPATION_PHASE = 'PARTICIPATION';
const PRE_AUCTION = 'PRE_AUCTION';

/** A phase takes at most this many reminder leads. */
export const MOST_REMINDER_LEADS = 5;
/** A check before the start is at least this long before it. */
const EARLIEST_CHECK_SECONDS = 5 * 60;
/** A check of no time: the participants are counted at the start only. */
const AT_THE_START = 'PT0S';

/** The minimum participants as their fields hold them: in the form, and in their own editor. */
export interface MinimumFieldValues {
  minimumCount: string;
  /** How long before the start they are counted too; no time for "at the start only". */
  minimumCheck: string;
}

export interface ParticipationValues extends MinimumFieldValues {
  /** Whether a minimum is asked for at all. */
  minimum: boolean;
  /** The steps not saved yet: the first save sends them. */
  steps: StepDraft[];
  /** How long before each step's deadline participants are reminded. */
  reminderLeads: string[];
}

export type ParticipationField = keyof ParticipationValues;

export const NEW_PARTICIPATION: ParticipationValues = {
  minimum: false,
  minimumCount: '2',
  minimumCheck: AT_THE_START,
  steps: [],
  reminderLeads: [],
};

// ---------- what the auction has saved

type HeldPolicy = NonNullable<Auction['policies']>[number] & {
  count?: number | null;
  preStartValidationDuration?: string | null;
};

/** The phase is set once it holds a policy, a step or a reminder lead: its first save is done. */
export function isParticipationSet(auction: Auction): boolean {
  const hasPolicy = (auction.policies ?? []).some(
    (policy) => policy.phase && nameOf(policy.phase) === PARTICIPATION_PHASE,
  );
  const hasStep = (auction.workflow ?? []).some(
    (step) => step.phase && nameOf(step.phase) === PRE_AUCTION,
  );
  return hasPolicy || hasStep || savedReminderLeadsOf(auction).length > 0;
}

export interface Minimum {
  count: number;
  /** No time for a check at the start only. */
  check: string;
}

export interface SavedMinimum extends Minimum {
  id: string;
}

export function savedMinimumOf(auction: Auction): SavedMinimum | null {
  const policies = (auction.policies ?? []) as HeldPolicy[];
  const held = policies.find(
    (policy) => policy.type && nameOf(policy.type) === MINIMUM_PARTICIPANTS_POLICY,
  );
  if (!held?.id) return null;
  return {
    id: held.id,
    count: held.count ?? 0,
    check: held.preStartValidationDuration ?? AT_THE_START,
  };
}

export function savedReminderLeadsOf(auction: Auction): string[] {
  return auction.settings?.reminderLeads?.preAuction ?? [];
}

/** The fields of the minimum: a saved one's, or a new one's. */
export function minimumFieldsOf(minimum: Minimum | null): MinimumFieldValues {
  if (!minimum) {
    const { minimumCount, minimumCheck } = NEW_PARTICIPATION;
    return { minimumCount, minimumCheck };
  }
  return { minimumCount: String(minimum.count), minimumCheck: minimum.check };
}

/** The form as the auction has it. Its saved steps are no drafts: they are shown as saved. */
export function participationValuesOf(auction: Auction): ParticipationValues {
  const minimum = savedMinimumOf(auction);
  return {
    minimum: minimum !== null,
    ...minimumFieldsOf(minimum),
    steps: [],
    reminderLeads: savedReminderLeadsOf(auction),
  };
}

// ---------- words

const isCheckedBeforeStart = (check: string): boolean => secondsOf(check) > 0;

/** "At least 4 participants, checked 1 hour before the start and again at the start". */
export function minimumSummary({ count, check }: Minimum): string {
  const participants = `At least ${count} participant${count === 1 ? '' : 's'}`;
  if (!isCheckedBeforeStart(check)) return `${participants}, checked at the start`;
  return `${participants}, checked ${timeWords(secondsOf(check))} before the start and again at the start`;
}

// ---------- rules

const COUNT_NEEDED = 'Give how many participants at least, 1 or more.';
// The backend's own sentences, so that a refusal reads the same wherever it is found.
const CHECK_TOO_LATE =
  'Check the participants at the start (leave the time empty) or at least 5 minutes before it';
const LEAD_NEEDS_TIME = 'A reminder lead must be longer than 0';
const LEAD_TWICE = 'Each reminder lead is given once';
const TOO_MANY_LEADS = `A phase takes at most ${MOST_REMINDER_LEADS} reminder leads`;

/** What is wrong with the minimum, each problem at its field. Empty: nothing. */
export function minimumProblemsOf(
  values: MinimumFieldValues,
): Partial<Record<keyof MinimumFieldValues, string>> {
  const problems: Partial<Record<keyof MinimumFieldValues, string>> = {};
  if ((wholeNumberOf(values.minimumCount) ?? 0) < 1) problems.minimumCount = COUNT_NEEDED;
  const check = secondsOf(values.minimumCheck);
  if (check > 0 && check < EARLIEST_CHECK_SECONDS) problems.minimumCheck = CHECK_TOO_LATE;
  return problems;
}

/** What is wrong with the reminder leads as a list, or null. */
export function reminderLeadsProblemOf(leads: readonly string[]): string | null {
  const lengths = leads.map(secondsOf);
  if (lengths.some((length) => length <= 0)) return LEAD_NEEDS_TIME;
  // "PT2H" and "PT120M" are one lead.
  if (new Set(lengths).size !== lengths.length) return LEAD_TWICE;
  if (lengths.length > MOST_REMINDER_LEADS) return TOO_MANY_LEADS;
  return null;
}

/**
 * The form's rules. A step is checked in its own editor before it joins the list. Once the phase
 * is set the minimum is a saved policy with an editor of its own, so the form checks its leads only.
 */
export function participationRules({ isSet }: { isSet: boolean }) {
  return z
    .object({
      minimum: z.boolean(),
      minimumCount: z.string(),
      minimumCheck: z.string(),
      steps: z.array(z.custom<StepDraft>()),
      reminderLeads: z.array(z.string()),
    })
    .superRefine((values, context) => {
      const problems: [ParticipationField, string][] =
        values.minimum && !isSet
          ? (Object.entries(minimumProblemsOf(values)) as [ParticipationField, string][])
          : [];
      const leadsProblem = reminderLeadsProblemOf(values.reminderLeads);
      if (leadsProblem) problems.push(['reminderLeads', leadsProblem]);
      for (const [field, message] of problems) {
        context.addIssue({ code: 'custom', path: [field], message });
      }
    });
}

// ---------- what is sent

/** The minimum as its policy; counted at the start only, its check is of no time. */
export function minimumPolicyInputOf(values: MinimumFieldValues): MinimumParticipantsPolicyInput {
  return {
    type: MINIMUM_PARTICIPANTS_POLICY,
    count: Number(values.minimumCount),
    preStartValidationDuration: isCheckedBeforeStart(values.minimumCheck)
      ? values.minimumCheck
      : AT_THE_START,
  };
}

/**
 * The phase as its first save sends it, each part only when it holds something. Null when the
 * form asks for nothing: participants then join directly, and nothing needs saving.
 */
export function preAuctionRulesInputOf(values: ParticipationValues): PreAuctionRulesInput | null {
  const rules: PreAuctionRulesInput = {
    ...(values.minimum ? { policies: [minimumPolicyInputOf(values)] } : {}),
    ...(values.steps.length > 0
      ? { steps: values.steps.map((step) => stepInputOf(step, PRE_AUCTION)) }
      : {}),
    ...(values.reminderLeads.length > 0 ? { reminderLeads: values.reminderLeads } : {}),
  };
  return Object.keys(rules).length > 0 ? rules : null;
}

const inOrder = (leads: readonly string[]): number[] =>
  leads.map(secondsOf).sort((one, other) => one - other);

/** The leads as a change of the saved ones, sent whole; null when they are the same leads. */
export function reminderLeadsChangeOf(
  saved: readonly string[],
  leads: readonly string[],
): PreAuctionRulesChange | null {
  const same = JSON.stringify(inOrder(saved)) === JSON.stringify(inOrder(leads));
  return same ? null : { reminderLeads: [...leads] };
}

// ---------- a refused save

export interface ParticipationProblem {
  field: ParticipationField;
  message: string;
}

const FIELD_OF_POLICY_PROPERTY: Record<string, ParticipationField> = {
  count: 'minimumCount',
  checkAtStartOrEarlyEnough: 'minimumCheck',
  preStartValidationDuration: 'minimumCheck',
};

/** Refusals about the steps as a whole, each in the backend's sentence. */
const STEP_REFUSALS = [
  'workflow-step-already-exists',
  'managed-type-not-found',
  'managed-type-revision-not-found',
  'managed-type-kind-mismatch',
  'managed-type-deleted',
  'payment-head-amount-too-precise',
  'payment-head-forward-only',
];

const TERMS_DOCUMENT_GONE =
  'The uploaded document of the terms is no longer there: open the step and upload it again.';

const POLICY_PROPERTY = /^policies\[\d+\]\.(.+)$/;
const STEP_PROPERTY = /^steps\[(\d+)\]/;

function problemOf(
  property: string,
  message: string,
  sent: ParticipationValues,
): ParticipationProblem | null {
  const ofPolicy = POLICY_PROPERTY.exec(property);
  if (ofPolicy) {
    const field = FIELD_OF_POLICY_PROPERTY[ofPolicy[1] ?? ''];
    return field ? { field, message } : null;
  }
  if (property.startsWith('reminderLeads')) return { field: 'reminderLeads', message };
  const ofStep = STEP_PROPERTY.exec(property);
  if (ofStep) {
    // The index is the step's place in what was sent.
    const name = sent.steps[Number(ofStep[1])]?.name;
    return { field: 'steps', message: name ? `${name}: ${message}` : message };
  }
  return property === 'steps' ? { field: 'steps', message } : null;
}

/** Where a refused first save is shown: each refused property at its field. Empty: not the form's own. */
export function participationProblemsOf(
  error: unknown,
  sent: ParticipationValues,
): ParticipationProblem[] {
  if (!isApiProblem(error)) return [];
  if (STEP_REFUSALS.includes(error.code)) return [{ field: 'steps', message: error.detail }];
  // The only file a first save names is the document of the terms.
  if (error.is('blob-not-found')) return [{ field: 'steps', message: TERMS_DOCUMENT_GONE }];
  return error.violations.flatMap((violation) => {
    const problem = problemOf(violation.field ?? '', violation.message, sent);
    return problem ? [problem] : [];
  });
}

const MINIMUM_REFUSALS: PolicyRefusals = {
  codes: ['policy-already-exists'],
  // The policy calls name the properties without the first save's `policies[0].` before them.
  labelOfProperty: {
    count: 'At least',
    checkAtStartOrEarlyEnough: 'Check also before the start',
    preStartValidationDuration: 'Check also before the start',
  },
};

/** What a refused change of the saved minimum says, or null when it is not about it. */
export const minimumRefusalOf = (error: unknown): string | null =>
  policyRefusalOf(error, MINIMUM_REFUSALS);
