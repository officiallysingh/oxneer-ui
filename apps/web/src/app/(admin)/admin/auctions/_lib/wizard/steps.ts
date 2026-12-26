export type WizardStepId = 1 | 2 | 3 | 4 | 5 | 6;

export interface WizardStepMeta {
  id: WizardStepId;
  label: string;
  /** Lead paragraph under the step title. Some steps word it by direction. */
  lead: (ctx: { forward: boolean; isPrivate: boolean }) => string;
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
      `Check that every step is complete and the rules read right, then publish. Publishing locks the rules${isPrivate ? '. After that, you invite people on the auction’s page.' : '.'}`,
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

/** The part of the setup summary a screen of the wizard shows; none for the review. */
export function setupStepNameOf(step: number): SetupStepName | undefined {
  return SETUP_STEP_NAMES[step - 1];
}

/** The step of the wizard a link asks for (`?step=3`), or the first when it names none. */
export function requestedStep(raw: string | null): WizardStepId {
  const requested = Number(raw);
  return WIZARD_STEPS.find((step) => step.id === requested)?.id ?? 1;
}

/** "Review and publish": the one place an auction is published from. */
export const REVIEW_STEP: WizardStepId = 6;

/** The address of an auction's setup, opened at one of its steps. */
export function setupPath(auctionId: string, step?: WizardStepId): string {
  const path = `/admin/auctions/${auctionId}/edit`;
  return step ? `${path}?step=${step}` : path;
}

/** The address of an auction's own page, where a published auction is run and looked at. */
export function viewPath(auctionId: string): string {
  return `/admin/auctions/${auctionId}/view`;
}

/**
 * The auction's participants with "Invite people" open (the view's `?tab=people&invite=1`):
 * nobody can enter an auction by invitation until someone is invited.
 */
export function invitePath(auctionId: string): string {
  return `${viewPath(auctionId)}?tab=people&invite=1`;
}

export const STEP_LABELS: Record<number, string> = Object.fromEntries(
  WIZARD_STEPS.map((step) => [step.id, step.label]),
);

/** The five screens that make up the setup. Publishing freezes them. */
export const SETUP_STEPS: readonly WizardStepId[] = [1, 2, 3, 4, 5];

export const isSetupStep = (step: number): boolean => step >= 1 && step <= 5;
