/**
 * What "Review and publish" shows of the setup, screen by screen (brief B6). Every sentence is
 * the setup summary's: its points, what it finds missing, its warnings and, with the full
 * descriptions, the evaluation of each rule and step. Nothing here is worked out by the UI.
 */
import {
  nameOf,
  type Auction,
  type AuctionSetupSummary,
  type SetupFinding,
  type SetupStepSummary,
} from '@oxneer/api';

import { describedPolicy, describedStep, type Described } from './described';
import { missingCount, setupMarkOf, warningCount, type SetupMark } from './setupMarks';
import { SETUP_STEP_NAMES, WIZARD_STEPS, invitePath, viewPath, type WizardStepId } from './steps';

type SetupPoint = NonNullable<SetupStepSummary['points']>[number];
type SetupEvaluation = NonNullable<SetupStepSummary['evaluations']>[number];

export interface ReviewPoint {
  key: string;
  /** The summary's short sentence. */
  text: string;
  /** About a rule or a step, set up or not: it leads to the screen where that is edited. */
  isRuleOrStep: boolean;
}

/** A rule or a step in the platform's full words. */
export interface ReviewDescription extends Described {
  key: string;
}

export interface ReviewScreen {
  /** The screen of the wizard where this part of the setup is edited. */
  screen: WizardStepId;
  title: string;
  mark: SetupMark;
  /** What blocks the publishing. */
  missing: SetupFinding[];
  /** What to notice before publishing. */
  warnings: SetupFinding[];
  points: ReviewPoint[];
  /** Only with the full descriptions: each rule and step that is set up. */
  descriptions: ReviewDescription[];
}

function pointsOf(points: readonly SetupPoint[]): ReviewPoint[] {
  const shown: ReviewPoint[] = [];
  points.forEach((point, index) => {
    const text = point.text?.trim();
    if (!text) return;
    shown.push({
      key: point.id ?? `${point.type ?? point.kind}-${index}`,
      text,
      isRuleOrStep: point.kind === 'POLICY' || point.kind === 'STEP',
    });
  });
  return shown;
}

function descriptionsOf(evaluations: readonly SetupEvaluation[]): ReviewDescription[] {
  const shown: ReviewDescription[] = [];
  evaluations.forEach((one, index) => {
    const evaluation = one.evaluation ?? null;
    const described = one.kind === 'STEP' ? describedStep(evaluation) : describedPolicy(evaluation);
    if (described) shown.push({ key: one.id ?? `${one.type}-${index}`, ...described });
  });
  return shown;
}

/** The five setup screens in their order, each with what the summary says of it. */
export function reviewScreensOf(summary: AuctionSetupSummary): ReviewScreen[] {
  return SETUP_STEP_NAMES.map((name, index) => {
    const step = summary.steps?.[name];
    return {
      screen: (index + 1) as WizardStepId,
      title: step?.name ?? WIZARD_STEPS[index]!.label,
      mark: setupMarkOf(step),
      missing: step?.missing ?? [],
      warnings: step?.warnings ?? [],
      points: pointsOf(step?.points ?? []),
      descriptions: descriptionsOf(step?.evaluations ?? []),
    };
  });
}

/** Only invited people take part: once published, the invitations are what comes next. */
export function isByInvitation(auction: Pick<Auction, 'accessibility'>): boolean {
  return auction.accessibility ? nameOf(auction.accessibility) === 'PRIVATE' : false;
}

/** Where an auction goes on once it is published, and what the way there is called. */
export interface WayOn {
  path: string;
  label: string;
}

/**
 * Publishing ends the setup: the auction goes on at its own page, where it is run. An auction by
 * invitation goes on at its invitations, since nobody can enter it until someone is invited.
 */
export function wayOnOf(auctionId: string, auction: Pick<Auction, 'accessibility'>): WayOn {
  return isByInvitation(auction)
    ? { path: invitePath(auctionId), label: 'Invite people' }
    : { path: viewPath(auctionId), label: 'Open the auction' };
}

/** What stands beside the publish button: why it can't be pressed, or what pressing it means. */
export function publishNoteOf(
  summary: AuctionSetupSummary | undefined,
  auction: Pick<Auction, 'accessibility'>,
): string | null {
  if (!summary) return null;
  if (summary.publishable !== true) return 'Complete what is missing to publish.';
  if (isByInvitation(auction)) {
    return 'Publishing freezes the setup. Then you invite the participants.';
  }
  return 'Publishing freezes the setup.';
}

export interface ReviewHeadline {
  /** The summary says the auction can be published. */
  ready: boolean;
  title: string;
  text: string;
}

const counted = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/** The review in one line: whether the auction can be published, and how much stands in the way. */
export function reviewHeadlineOf(summary: AuctionSetupSummary): ReviewHeadline {
  const warnings = warningCount(summary);
  if (summary.publishable) {
    const toCheck =
      warnings > 0 ? `${counted(warnings, 'warning', 'warnings')} to check.` : 'No warnings.';
    return { ready: true, title: 'Ready to publish', text: `Every screen is complete. ${toCheck}` };
  }

  const missing = missingCount(summary);
  return {
    ready: false,
    title:
      missing > 0
        ? `${counted(missing, 'thing', 'things')} missing before the auction can be published`
        : 'Not ready to publish yet',
    text:
      warnings > 0
        ? `${counted(warnings, 'warning', 'warnings')} to check as well.`
        : 'Each is listed with its screen below.',
  };
}
