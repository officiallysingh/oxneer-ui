import type { BasicsState, WizardState } from './types';

export type WizardStepId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface WizardStepMeta {
  id: WizardStepId;
  label: string;
  /** Lead paragraph under the step title. Some steps word it by direction. */
  lead: (ctx: { forward: boolean; isPrivate: boolean }) => string;
  /** Step 7 sits under an "After publishing" heading in the rail. */
  afterPublishing?: boolean;
}

export const WIZARD_STEPS: readonly WizardStepMeta[] = [
  {
    id: 1,
    label: 'Basics and unit',
    lead: ({ forward }) =>
      `Pick the auction type and direction first. They decide what the next steps show. Then describe what you’re ${forward ? 'selling' : 'buying'}.`,
  },
  {
    id: 2,
    label: 'Offer rules',
    lead: ({ forward }) =>
      `How ${forward ? 'bids' : 'asks'} are made, how the price may move over time, and what ${forward ? 'bidders' : 'suppliers'} see.`,
  },
  {
    id: 3,
    label: 'Schedule and closing',
    lead: ({ forward }) =>
      `When bidding runs, how it ends, and whether late ${forward ? 'bids' : 'asks'} extend it.`,
  },
  {
    id: 4,
    label: 'Participation',
    lead: () =>
      'How many people must be ready for the auction to go live, and what each of them must do first.',
  },
  {
    id: 5,
    label: 'Award',
    lead: () =>
      'What happens at the close: who wins, how a tie is broken where offers can tie, and whether you confirm the award. Then what the winner completes after it.',
  },
  {
    id: 6,
    label: 'Review and publish',
    lead: ({ isPrivate }) =>
      `Check that every step is complete and the rules read right, then publish. Publishing locks the rules${isPrivate ? '. After that, you invite people.' : '.'}`,
  },
  {
    id: 7,
    label: 'Invite participants',
    afterPublishing: true,
    lead: () =>
      'Invite the people who can take part, then check the details they send and approve or reject them.',
  },
];

/** The parts of the setup summary, as the backend names them, in the order of their screens. */
export const SETUP_STEP_NAMES = [
  'BASICS_AND_UNIT',
  'OFFER_RULES',
  'SCHEDULE_AND_CLOSING',
  'PARTICIPATION',
  'AWARD',
] as const;
export type SetupStepName = (typeof SETUP_STEP_NAMES)[number];

/** The screen of the wizard that holds a part of the setup summary. */
export function screenOf(name: string): WizardStepId | undefined {
  const index = SETUP_STEP_NAMES.indexOf(name as SetupStepName);
  return index < 0 ? undefined : ((index + 1) as WizardStepId);
}

/** The part of the setup summary a screen of the wizard shows; none for the review and the invitations. */
export function setupStepNameOf(step: number): SetupStepName | undefined {
  return SETUP_STEP_NAMES[step - 1];
}

/** The step of the wizard a link asks for (`?step=3`), or the first when it names none. */
export function requestedStep(raw: string | null): WizardStepId {
  const requested = Number(raw);
  return WIZARD_STEPS.find((step) => step.id === requested)?.id ?? 1;
}

/** The address of an auction's setup, opened at one of its steps. */
export function setupPath(auctionId: string, step?: WizardStepId): string {
  const path = `/admin/auctions/${auctionId}/edit`;
  return step ? `${path}?step=${step}` : path;
}

export const STEP_LABELS: Record<number, string> = Object.fromEntries(
  WIZARD_STEPS.map((step) => [step.id, step.label]),
);

/** The five screens that make up the setup. Publishing freezes them. */
export const SETUP_STEPS: readonly WizardStepId[] = [1, 2, 3, 4, 5];

export const isSetupStep = (step: number): boolean => step >= 1 && step <= 5;

export const PRESETS = [
  { value: 'none', label: 'None: I’ll set everything myself' },
  { value: 'english', label: 'English: forward, open bidding, winner pays own bid' },
  { value: 'reverseL1', label: 'Reverse L1: reverse, open bidding, rank only' },
] as const;

/** Applies a preset on top of the current state. It only fills Offer rules and
 *  Award; everything else stays as the admin set it. */
export function applyPreset(state: WizardState, preset: string): WizardState {
  const basics: BasicsState = { ...state.basics, preset };
  if (preset === 'english') {
    return {
      ...state,
      basics: { ...basics, direction: 'FORWARD' },
      offer: { ...state.offer, mechanism: 'OPEN', offerVisibility: 'FULL' },
      award: { ...state.award, winnerKth: '1', winnerPriceKth: '1' },
    };
  }
  if (preset === 'reverseL1') {
    return {
      ...state,
      basics: { ...basics, direction: 'REVERSE' },
      offer: { ...state.offer, mechanism: 'OPEN', offerVisibility: 'RANK' },
      award: { ...state.award, winnerKth: '1', winnerPriceKth: '1' },
    };
  }
  return { ...state, basics };
}
