/**
 * Publishing an auction, as its dialog needs it: what the setup summary says is missing, the
 * auctioneer's answer to "until when can people enter?", and where each refusal is shown
 * (setup.md, "Publish").
 */
import {
  isApiProblem,
  type AuctionSetupSummary,
  type EntryClose,
  type EntryCloseTypeName,
} from '@oxneer/api';

import { toDuration } from '@/lib/format/duration';

import type { WizardStepId } from './wizard/steps';

type SetupStepName =
  'BASICS_AND_UNIT' | 'OFFER_RULES' | 'SCHEDULE_AND_CLOSING' | 'PARTICIPATION' | 'AWARD';

/** The screen of the wizard that holds each part of the setup summary, in the order of the screens. */
const SCREEN_OF: Record<SetupStepName, WizardStepId> = {
  BASICS_AND_UNIT: 1,
  OFFER_RULES: 2,
  SCHEDULE_AND_CLOSING: 3,
  PARTICIPATION: 4,
  AWARD: 5,
};

/** What one setup screen still lacks. */
export interface MissingOnScreen {
  screen: WizardStepId;
  /** The screen's name, as the platform words it. */
  name: string;
  /** The platform's sentences. */
  findings: string[];
}

/** What blocks the publishing, screen by screen in the order of the screens. Empty when nothing does. */
export function missingOf(summary: AuctionSetupSummary): MissingOnScreen[] {
  return Object.entries(summary.steps ?? {})
    .flatMap(([key, step]) => {
      const screen = SCREEN_OF[key as SetupStepName];
      const findings = (step.missing ?? []).flatMap((finding) => finding.message ?? []);
      if (!screen || findings.length === 0) return [];
      return [{ screen, name: step.name ?? key, findings }];
    })
    .sort((one, other) => one.screen - other.screen);
}

/** The units the time before the close is entered in. */
export type LeadUnit = 'minutes' | 'hours';

/** The answer to "until when can people enter?", as the dialog holds it. Nothing is chosen at first. */
export interface EntryCloseAnswer {
  type: EntryCloseTypeName | null;
  /** As typed: how long before the scheduled close, for `BEFORE_CLOSE`. */
  leadAmount: string;
  leadUnit: LeadUnit;
}

export const NO_ANSWER: EntryCloseAnswer = { type: null, leadAmount: '', leadUnit: 'minutes' };

const WHOLE_NUMBER_ABOVE_ZERO = /^[1-9]\d*$/;

/** What is wrong with the typed time before the close, or null. Asked only for `BEFORE_CLOSE`. */
export function leadProblemOf(answer: EntryCloseAnswer): string | null {
  if (answer.type !== 'BEFORE_CLOSE') return null;
  if (answer.leadAmount.trim() === '') return 'Enter how long before the scheduled close';
  if (!WHOLE_NUMBER_ABOVE_ZERO.test(answer.leadAmount.trim())) {
    return 'Enter a whole number above 0';
  }
  return null;
}

/** The answer as the publish call takes it, or null while it is not complete. */
export function entryCloseOf(answer: EntryCloseAnswer): EntryClose | null {
  if (answer.type === null || leadProblemOf(answer) !== null) return null;
  if (answer.type !== 'BEFORE_CLOSE') return { type: answer.type };

  const lead = toDuration({ amount: Number(answer.leadAmount.trim()), unit: answer.leadUnit });
  return { type: 'BEFORE_CLOSE', lead };
}

/**
 * Where a refused publishing is shown:
 * - `lead`: at the time before the close, in the platform's sentence;
 * - `setup`: in the dialog, which reads the setup summary again, since what it showed no
 *   longer holds (something is missing now, or the question is asked or no longer asked);
 * - `gone`: the auction is not one to publish any more, so the dialog closes and the list says why;
 * - `other`: in the dialog, as it came.
 */
export type RefusalPlace = 'lead' | 'setup' | 'gone' | 'other';

export interface PublishRefusal {
  place: RefusalPlace;
  /** The platform's sentence. */
  sentence: string;
}

const UNEXPECTED = 'The auction could not be published. Try again.';

const LEAD_VIOLATION = /^entryClose\.lead/;

// The codes of `POST /auctions/{id}/publish` this dialog acts on (setup.md, "Publish").
const LEAD_TOO_LONG = 'entry-close-lead-exceeds-schedule';
const SETUP_IS_ANOTHER_NOW: readonly string[] = [
  'auction-setup-incomplete',
  'auction-publish-needs-entry-close',
  'entry-close-not-for-mechanism',
  'entry-close-not-with-step-deadline',
];
const NOT_ONE_TO_PUBLISH: readonly string[] = ['auction-publish-not-allowed', 'auction-not-found'];

function placeOfCode(code: string): RefusalPlace {
  if (code === LEAD_TOO_LONG) return 'lead';
  if (SETUP_IS_ANOTHER_NOW.includes(code)) return 'setup';
  if (NOT_ONE_TO_PUBLISH.includes(code)) return 'gone';
  return 'other';
}

export function refusalOf(problem: unknown): PublishRefusal {
  if (!isApiProblem(problem)) return { place: 'other', sentence: UNEXPECTED };

  const aboutTheLead = problem.violations.find(({ field }) => LEAD_VIOLATION.test(field ?? ''));
  if (aboutTheLead) return { place: 'lead', sentence: aboutTheLead.message };

  return { place: placeOfCode(problem.code), sentence: problem.detail };
}
