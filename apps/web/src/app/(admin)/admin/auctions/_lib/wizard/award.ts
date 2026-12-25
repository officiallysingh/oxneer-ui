/**
 * Setup screen 5, Award: who wins (shown, not chosen), how a tie is broken, whether the
 * auctioneer confirms the award, the winner's steps, when the winner is reminded and what a
 * missed deadline does (setup.md, "Screen 5: Award"). The first save sends the phase whole; from
 * then on a policy and a step are each changed on their own, and the reminder leads and the
 * missed-deadline choice are the screen's own settings.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type AwardLapseName,
  type MissedDeadlineActionName,
  type PostAuctionRulesChange,
  type PostAuctionRulesInput,
  type TieBreakingPolicyType,
} from '@oxneer/api';
import { z } from 'zod';

import { areSameLeads, reminderLeadsProblemOf } from './reminder-leads';
import { secondsOf, timeWords } from './rule-words';
import {
  sentStepProblemOf,
  sentStepsRefusalOf,
  stepInputOf,
  type StepDraft,
} from './workflow-steps';

export const EARLIEST_TIE_POLICY = 'EARLIEST_OFFER_TIE_BREAKING_POLICY' as const;
export const RANDOM_TIE_POLICY = 'RANDOM_TIE_BREAKING_POLICY' as const;
export const AWARD_CONFIRMATION_POLICY = 'AWARD_CONFIRMATION_POLICY' as const;
const CLEARING_PHASE = 'CLEARING';
const POST_AUCTION = 'POST_AUCTION';

/** The policies of the clearing phase that come with the auction: they don't make the phase set. */
const COMES_WITH_THE_AUCTION = ['RESERVE_PRICE_POLICY', 'WINNER_DETERMINATION_POLICY'];

const TIE_POLICIES: readonly string[] = [EARLIEST_TIE_POLICY, RANDOM_TIE_POLICY];

export interface AwardValues {
  /** How a tie is broken; empty while not chosen. Sent only where offers can tie. */
  tieBreaking: TieBreakingPolicyType | '';
  /** Whether the auctioneer confirms the award. */
  confirmation: boolean;
  /** How long from the close the auctioneer has to confirm. */
  confirmWithin: string;
  /** What happens to an award nobody decided in time. */
  onLapse: AwardLapseName;
  /** The winner's steps not saved yet: the first save sends them. */
  steps: StepDraft[];
  /** How long before each step's deadline the winner is reminded. */
  reminderLeads: string[];
  /** What a missed deadline of a mandatory step does; empty while not answered. */
  missedDeadlineAction: MissedDeadlineActionName | '';
}

export type AwardField = keyof AwardValues;

export const NEW_AWARD: AwardValues = {
  tieBreaking: '',
  confirmation: false,
  confirmWithin: 'PT24H',
  onLapse: 'FAIL',
  steps: [],
  reminderLeads: [],
  missedDeadlineAction: '',
};

// ---------- what the auction has saved

type HeldPolicy = NonNullable<Auction['policies']>[number] & {
  confirmWithin?: string | null;
  onLapse?: Parameters<typeof nameOf<AwardLapseName>>[0] | null;
};

const typeOf = (policy: HeldPolicy): string => (policy.type ? nameOf(policy.type) : '');
const heldPolicies = (auction: Auction): HeldPolicy[] => (auction.policies ?? []) as HeldPolicy[];

/**
 * Offers can tie where they are made without seeing the others: in a sealed auction, and in a
 * clock that runs until one participant is left. Before the offer rules are saved nothing says.
 */
export function canOffersTie(auction: Auction): boolean {
  const protocol = auction.protocol;
  if (!protocol?.mechanism) return false;
  const mechanism: string = nameOf(protocol.mechanism);
  if (mechanism === 'SEALED') return true;
  // Only a clock's protocol says a format.
  const format: string = 'format' in protocol && protocol.format ? nameOf(protocol.format) : '';
  return mechanism === 'CLOCKED' && format === 'LAST_REMAINING';
}

/**
 * The phase is set once it holds a policy of its own, a step or a reminder lead: its first save
 * is done. The winner rule and the reserve price come with the auction and don't count.
 */
export function isAwardSet(auction: Auction): boolean {
  const hasPolicy = heldPolicies(auction).some(
    (policy) =>
      policy.phase &&
      nameOf(policy.phase) === CLEARING_PHASE &&
      !COMES_WITH_THE_AUCTION.includes(typeOf(policy)),
  );
  const hasStep = (auction.workflow ?? []).some(
    (step) => step.phase && nameOf(step.phase) === POST_AUCTION,
  );
  return hasPolicy || hasStep || savedWinnerLeadsOf(auction).length > 0;
}

export interface SavedTieBreaking {
  id: string;
  type: TieBreakingPolicyType;
}

export function savedTieBreakingOf(auction: Auction): SavedTieBreaking | null {
  const held = heldPolicies(auction).find((policy) => TIE_POLICIES.includes(typeOf(policy)));
  if (!held?.id) return null;
  return { id: held.id, type: typeOf(held) as TieBreakingPolicyType };
}

export interface Confirmation {
  confirmWithin: string;
  onLapse: AwardLapseName;
}

export interface SavedConfirmation extends Confirmation {
  id: string;
}

export function savedConfirmationOf(auction: Auction): SavedConfirmation | null {
  const held = heldPolicies(auction).find((policy) => typeOf(policy) === AWARD_CONFIRMATION_POLICY);
  if (!held?.id) return null;
  return {
    id: held.id,
    confirmWithin: held.confirmWithin ?? NEW_AWARD.confirmWithin,
    onLapse: held.onLapse ? nameOf(held.onLapse) : NEW_AWARD.onLapse,
  };
}

export function savedWinnerLeadsOf(auction: Auction): string[] {
  return auction.settings?.reminderLeads?.postAuction ?? [];
}

export function savedMissedDeadlineActionOf(auction: Auction): MissedDeadlineActionName | '' {
  const held = auction.settings?.missedDeadlineAction;
  return held ? nameOf(held) : '';
}

/** The form as the auction has it. Its saved steps are no drafts: they are shown as saved. */
export function awardValuesOf(auction: Auction): AwardValues {
  const confirmation = savedConfirmationOf(auction);
  return {
    tieBreaking: savedTieBreakingOf(auction)?.type ?? NEW_AWARD.tieBreaking,
    confirmation: confirmation !== null,
    confirmWithin: confirmation?.confirmWithin ?? NEW_AWARD.confirmWithin,
    onLapse: confirmation?.onLapse ?? NEW_AWARD.onLapse,
    steps: [],
    reminderLeads: savedWinnerLeadsOf(auction),
    missedDeadlineAction: savedMissedDeadlineActionOf(auction),
  };
}

// ---------- words

/** Who wins and at which price: the platform's one rule, said by the way the auction runs. */
export function winnerRuleWords(direction: 'FORWARD' | 'REVERSE'): string {
  return direction === 'REVERSE'
    ? 'The lowest ask wins and is paid its own price'
    : 'The highest bid wins and pays its own price';
}

export const SECOND_PRICE_NOT_YET =
  'Second price is not available yet: the winner pays their own offer (First price)';

export const TIE_CHOICES: { value: TieBreakingPolicyType; title: string; description: string }[] = [
  {
    value: EARLIEST_TIE_POLICY,
    title: 'Earliest offer wins a tie',
    description: 'Of the best offers at one price, the one made first wins.',
  },
  {
    value: RANDOM_TIE_POLICY,
    title: 'Random',
    description: 'Of the best offers at one price, one is drawn.',
  },
];

const TIE_SUMMARY: Record<TieBreakingPolicyType, string> = {
  EARLIEST_OFFER_TIE_BREAKING_POLICY: 'The earliest offer wins a tie',
  RANDOM_TIE_BREAKING_POLICY: 'A tie is broken at random',
};

export const tieBreakingSummary = (type: TieBreakingPolicyType): string => TIE_SUMMARY[type];

export const LAPSE_CHOICES: { value: AwardLapseName; label: string; says: string }[] = [
  { value: 'FAIL', label: 'Fail', says: 'The auction ends without a winner.' },
  { value: 'AWARD', label: 'Award', says: 'The winner is awarded automatically.' },
];

export const NO_CONFIRMATION = 'The winner is awarded at the close, without a confirmation';

const AFTER_A_LAPSE: Record<AwardLapseName, string> = {
  FAIL: 'an undecided award ends the auction without a winner',
  AWARD: 'an undecided award goes to the winner',
};

/** "You confirm the award within 1 day of the close; an undecided award ends the auction without a winner". */
export function confirmationSummary({ confirmWithin, onLapse }: Confirmation): string {
  const within = timeWords(secondsOf(confirmWithin));
  return `You confirm the award within ${within} of the close; ${AFTER_A_LAPSE[onLapse]}`;
}

/** "The highest bid · own price": the winner rule in the few words the summary at the side has room for. */
export function winnerInShort(direction: 'FORWARD' | 'REVERSE'): string {
  return direction === 'REVERSE' ? 'The lowest ask · own price' : 'The highest bid · own price';
}

export interface AwardFacts {
  /** How a tie is broken; null where offers can't tie and the auction holds no tie rule. */
  tie: string | null;
  confirmation: string;
}

/** The award as the auction has it saved, in the few words the summary at the side has room for. */
export function awardFactsOf(auction: Auction): AwardFacts {
  const tie = savedTieBreakingOf(auction);
  const confirmation = savedConfirmationOf(auction);
  const noTieRule = canOffersTie(auction) ? 'No tie rule yet' : null;
  return {
    tie: tie ? tieBreakingSummary(tie.type) : noTieRule,
    confirmation: confirmation
      ? `You confirm within ${timeWords(secondsOf(confirmation.confirmWithin))}`
      : 'Awarded at the close',
  };
}

/**
 * What each answer to a missed deadline means, said to the auctioneer. Which answers there are,
 * and in which order, is the backend's list; one it adds later is shown in the list's own words.
 */
export const MISSED_DEADLINE_WORDS: Record<
  string,
  { title: string; says: string; hints: string[] }
> = {
  END_AUCTION: {
    title: 'The auction ends.',
    says: 'If the winner misses the deadline of a mandatory step, the auction ends unfulfilled at once. This can’t be undone.',
    hints: [],
  },
  AWAIT_DECISION: {
    title: 'I decide.',
    says: 'If the winner misses a deadline, the auction waits for me: I record the step for the winner, or I end the auction.',
    hints: [
      'The auction stays awarded until you decide.',
      'A winner who missed a payment that is paid online can still pay it while you decide: you then accept or decline that late payment.',
    ],
  },
};

export const MISSED_DEADLINE_IS_READ =
  'Participants read this choice on the auction page before they make an offer. It can be changed until the auction is published.';

// ---------- rules

const CONFIRM_TIME_NEEDED = 'Give how long you have to confirm the award, more than 0.';

/** What is wrong with the time to confirm in, or null. */
export const confirmWithinProblemOf = (confirmWithin: string): string | null =>
  secondsOf(confirmWithin) > 0 ? null : CONFIRM_TIME_NEEDED;

/** The question of a missed deadline is asked only while a step of the winner is mandatory. */
export const hasMandatoryStep = (steps: readonly { mandatory: boolean }[]): boolean =>
  steps.some((step) => step.mandatory);

/**
 * The form's rules. A step is checked in its own editor before it joins the list. Once the phase
 * is set the confirmation is a saved policy with an editor of its own, so the form checks its
 * leads only. What the auction still needs before it is published is the summary's to say.
 */
export function awardRules({ isSet }: { isSet: boolean }) {
  return z
    .object({
      tieBreaking: z.string(),
      confirmation: z.boolean(),
      confirmWithin: z.string(),
      onLapse: z.string(),
      steps: z.array(z.custom<StepDraft>()),
      reminderLeads: z.array(z.string()),
      missedDeadlineAction: z.string(),
    })
    .superRefine((values, context) => {
      const problems: [AwardField, string | null][] = [
        [
          'confirmWithin',
          values.confirmation && !isSet ? confirmWithinProblemOf(values.confirmWithin) : null,
        ],
        ['reminderLeads', reminderLeadsProblemOf(values.reminderLeads)],
      ];
      for (const [field, message] of problems) {
        if (message) context.addIssue({ code: 'custom', path: [field], message });
      }
    });
}

// ---------- what is sent

const TIE_POLICY_NAME: Record<TieBreakingPolicyType, string> = {
  EARLIEST_OFFER_TIE_BREAKING_POLICY: 'Earliest offer wins a tie',
  RANDOM_TIE_BREAKING_POLICY: 'A tie is broken at random',
};

/** A tie rule as its policy. The backend's own default name is the name of its type. */
export const tieBreakingInputOf = (type: TieBreakingPolicyType) => ({
  type,
  name: TIE_POLICY_NAME[type],
});

export const confirmationInputOf = ({ confirmWithin, onLapse }: Confirmation) => ({
  type: AWARD_CONFIRMATION_POLICY,
  name: 'Award confirmation',
  confirmWithin,
  onLapse,
});

type SentPolicies = NonNullable<PostAuctionRulesInput['policies']>;

function policiesOf(values: AwardValues, canTie: boolean): SentPolicies {
  return [
    ...(canTie && values.tieBreaking !== '' ? [tieBreakingInputOf(values.tieBreaking)] : []),
    ...(values.confirmation ? [confirmationInputOf(values)] : []),
  ];
}

/**
 * The phase as its first save sends it, each part only when it holds something. Null when the
 * form asks for nothing: the winner is then awarded at the close, and nothing needs saving.
 * A tie rule goes only where offers can tie, the answer to a missed deadline only with a
 * mandatory step: elsewhere the backend refuses them.
 */
export function postAuctionRulesInputOf(
  values: AwardValues,
  { canTie }: { canTie: boolean },
): PostAuctionRulesInput | null {
  const policies = policiesOf(values, canTie);
  const answersMissedDeadline =
    hasMandatoryStep(values.steps) && values.missedDeadlineAction !== '';
  const rules: PostAuctionRulesInput = {
    ...(policies.length > 0 ? { policies } : {}),
    ...(values.steps.length > 0
      ? { steps: values.steps.map((step) => stepInputOf(step, POST_AUCTION)) }
      : {}),
    ...(values.reminderLeads.length > 0 ? { reminderLeads: values.reminderLeads } : {}),
    ...(answersMissedDeadline && values.missedDeadlineAction !== ''
      ? { missedDeadlineAction: values.missedDeadlineAction }
      : {}),
  };
  return Object.keys(rules).length > 0 ? rules : null;
}

/** The settings the phase holds of its own once it is set. */
export type AwardSettings = Pick<AwardValues, 'reminderLeads' | 'missedDeadlineAction'>;

/**
 * The phase's own settings as a change of the saved ones: the leads whole when they differ, the
 * answer to a missed deadline when it is asked, given and another. Null when nothing differs.
 */
export function awardSettingsChangeOf(
  saved: Readonly<AwardSettings>,
  values: Readonly<AwardSettings>,
  { asksMissedDeadline }: { asksMissedDeadline: boolean },
): PostAuctionRulesChange | null {
  const answer = values.missedDeadlineAction;
  const change: PostAuctionRulesChange = {
    ...(areSameLeads(saved.reminderLeads, values.reminderLeads)
      ? {}
      : { reminderLeads: [...values.reminderLeads] }),
    ...(asksMissedDeadline && answer !== '' && answer !== saved.missedDeadlineAction
      ? { missedDeadlineAction: answer }
      : {}),
  };
  return Object.keys(change).length > 0 ? change : null;
}

// ---------- a refused save

export interface AwardProblem {
  field: AwardField;
  message: string;
}

/** Refusals about how a tie is broken, each in the backend's sentence. */
const TIE_REFUSALS = [
  'policy-not-for-mechanism',
  'tie-breaking-already-set',
  'tie-break-needs-another-round',
];

const FIELD_OF_POLICY_PROPERTY: Record<string, AwardField> = {
  confirmWithin: 'confirmWithin',
  onLapse: 'onLapse',
};

const POLICY_PROPERTY = /^policies\[\d+\]\.(.+)$/;

function problemOf(property: string, message: string, sent: AwardValues): AwardProblem | null {
  const ofPolicy = POLICY_PROPERTY.exec(property);
  if (ofPolicy) {
    const field = FIELD_OF_POLICY_PROPERTY[ofPolicy[1] ?? ''];
    return field ? { field, message } : null;
  }
  if (property.startsWith('reminderLeads')) return { field: 'reminderLeads', message };
  if (property.startsWith('missedDeadlineAction')) {
    return { field: 'missedDeadlineAction', message };
  }
  const ofSteps = sentStepProblemOf(property, message, sent.steps);
  return ofSteps ? { field: 'steps', message: ofSteps } : null;
}

/** Where a refused save is shown: each refused property at its field. Empty: not the form's own. */
export function awardProblemsOf(error: unknown, sent: AwardValues): AwardProblem[] {
  if (!isApiProblem(error)) return [];
  if (TIE_REFUSALS.includes(error.code)) return [{ field: 'tieBreaking', message: error.detail }];
  const ofSteps = sentStepsRefusalOf(error);
  if (ofSteps) return [{ field: 'steps', message: ofSteps }];
  return error.violations.flatMap((violation) => {
    const problem = problemOf(violation.field ?? '', violation.message, sent);
    return problem ? [problem] : [];
  });
}
