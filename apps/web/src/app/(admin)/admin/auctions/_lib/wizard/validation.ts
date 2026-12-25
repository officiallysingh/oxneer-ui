import type {
  AwardState,
  BasicsState,
  OfferState,
  ParticipationState,
  ScheduleState,
  WizardState,
} from './types';
import { auctioneersProblem } from './auctioneers';
import { MAX_TAGS, startEmailProblem, tagProblem } from './basics';
import { STEP_LABELS } from './steps';
import { endTimeFor, parseDuration } from './summary';
import { zonedInputToDate } from './zonedTime';

export { STEP_LABELS };

/** The characters the backend takes in no title (setup.md, "Create"). */
const NOT_IN_A_TITLE = /[`~!?^]/;
const NOT_REMOVED = 'can be changed but not removed once it is saved. Put a text in again.';

/**
 * The Basics screen's own checks. `saved` is what the backend holds of an auction that exists:
 * a saved description or reference can be changed, the backend has no way to remove it (BF-20-05).
 */
export function validateBasics(basics: BasicsState, saved?: BasicsState): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = basics.title.trim();
  if (!title) errors.title = 'Title is required.';
  else if (title.length < 5) errors.title = 'Title must be at least 5 characters.';
  else if (title.length > 100) errors.title = 'Title must be at most 100 characters.';
  else if (NOT_IN_A_TITLE.test(title)) errors.title = 'A title takes none of ` ~ ! ? ^';

  const description = basics.description.trim();
  if (description && description.length < 5) {
    errors.description = 'A description has at least 5 characters.';
  } else if (description.length > 256) {
    errors.description = 'A description has at most 256 characters.';
  } else if (!description && saved?.description.trim()) {
    errors.description = `A description ${NOT_REMOVED}`;
  }

  const referenceId = basics.referenceId.trim();
  if (referenceId.length > 100) errors.referenceId = 'A reference has at most 100 characters.';
  else if (!referenceId && saved?.referenceId.trim()) {
    errors.referenceId = `A reference ${NOT_REMOVED}`;
  }

  const firstBadTag = basics.tags.map(tagProblem).find(Boolean);
  if (basics.tags.length > MAX_TAGS) errors.tags = `An auction has at most ${MAX_TAGS} tags.`;
  else if (firstBadTag) errors.tags = firstBadTag;

  const startEmail = startEmailProblem(basics.startEmail, basics.startEmailMinutes);
  if (startEmail) errors.startEmail = startEmail;

  const auctioneers = auctioneersProblem(basics.auctioneers, saved?.auctioneers);
  if (auctioneers) errors.auctioneers = auctioneers;

  const unitName = basics.unitName.trim();
  if (!unitName) errors.unitName = 'Name the unit bidders will see.';
  else if (unitName.length < 3) errors.unitName = 'The unit name must be at least 3 characters.';
  if (!basics.items.length) errors.items = 'Add at least one listing.';
  if (basics.unitType === 'SINGLE_UNIT' && basics.items.length > 1) {
    errors.items = 'A Single Unit can only contain one listing. Switch to a Bundle for more.';
  }

  const openingPrice = parseFloat(basics.openingPrice);
  if (!basics.openingPrice || Number.isNaN(openingPrice) || openingPrice <= 0) {
    errors.openingPrice = 'Enter an opening price above zero.';
  }

  if (basics.reserveEnabled) {
    const reserve = parseFloat(basics.reserveAmount);
    const forward = basics.direction === 'FORWARD';
    if (!basics.reserveAmount || Number.isNaN(reserve) || reserve <= 0) {
      errors.reserveAmount = 'Enter a reserve above zero, or switch the reserve off.';
    } else if (openingPrice > 0 && forward && reserve < openingPrice) {
      // The API stores the reserve as a margin added to the opening price.
      errors.reserveAmount = 'The reserve can’t be below the opening price.';
    } else if (openingPrice > 0 && !forward && reserve > openingPrice) {
      errors.reserveAmount = 'The maximum price can’t be above the starting price.';
    }
  }

  return errors;
}

const windowMinutes = (duration: string) => {
  const { hours, minutes } = parseDuration(duration);
  return hours * 60 + minutes;
};

function validateClockWindows(offer: OfferState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!offer.clockWindows.length) {
    errors.windows = 'Add at least one clock window.';
    return errors;
  }
  for (const [index, window] of offer.clockWindows.entries()) {
    const label = `Window ${index + 1}`;
    if (!(parseFloat(window.value) > 0)) {
      errors.windows = `${label}: the price needs to move by more than zero.`;
    } else if (!(parseInt(window.clockEveryMinutes, 10) >= 1)) {
      errors.windows = `${label}: the clock needs to tick at least every minute.`;
    } else if (!(parseFloat(window.clockStopAt) > 0)) {
      errors.windows = `${label}: set where the clock stops.`;
    } else if (index < offer.clockWindows.length - 1 && windowMinutes(window.duration) <= 0) {
      errors.windows = `${label}: give it a length, or remove the windows after it.`;
    }
    if (errors.windows) break;
  }
  return errors;
}

export function validateOffer(offer: OfferState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (offer.mechanism === 'CLOCK') return validateClockWindows(offer);
  // Sealed auctions have no price progression.
  if (offer.mechanism !== 'OPEN') return errors;
  if (!offer.windows.length) {
    errors.windows = 'Add at least one price window.';
    return errors;
  }
  for (const [index, window] of offer.windows.entries()) {
    const value = parseFloat(window.value);
    if (Number.isNaN(value) || value <= 0) {
      errors.windows = 'Every window needs a positive step or percentage.';
      break;
    }
    if (window.type === 'RANGE') {
      const max = parseFloat(window.maxValue);
      if (Number.isNaN(max) || max <= value) {
        errors.windows = 'The upper end of a percentage range must be above the lower end.';
        break;
      }
    }
    const last = index === offer.windows.length - 1;
    if (!last && windowMinutes(window.duration) <= 0) {
      errors.windows = `Window ${index + 1}: give it a length, or remove the windows after it.`;
      break;
    }
  }
  return errors;
}

/** The schedule API takes open auctions only for now (OFFER_MECHANISM_NOT_SUPPORTED). */
const SCHEDULE_OPEN_ONLY =
  'Only open bidding can be scheduled for now. Clock auctions can’t be scheduled yet.';

export function validateSchedule(
  schedule: ScheduleState,
  {
    allowPastStart = false,
    softClose = true,
    timeZone,
  }: {
    allowPastStart?: boolean;
    /** False for clock and sealed auctions. */ softClose?: boolean;
    /** The auction's time zone; the inputs are wall-clock times in it. */
    timeZone?: string;
  } = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  const toDate = (value: string) =>
    timeZone ? zonedInputToDate(value, timeZone) : value ? new Date(value) : null;
  const start = schedule.startTime ? toDate(schedule.startTime) : null;
  if (!start || Number.isNaN(start.getTime())) {
    errors.startTime = 'Pick when bidding opens.';
  } else if (!allowPastStart && start.getTime() <= Date.now()) {
    errors.startTime = 'Bidding must open in the future.';
  }

  const closing = endTimeFor(schedule);
  const end = closing ? toDate(closing) : null;
  if (!end || Number.isNaN(end.getTime())) {
    errors.endTime = 'Set when bidding closes.';
  } else if (start && !Number.isNaN(start.getTime()) && end <= start) {
    errors.endTime = 'Bidding must close after it opens.';
  }

  if (softClose && schedule.softCloseEnabled) {
    if (!(parseInt(schedule.extendMinutes, 10) > 0)) {
      errors.general = 'Soft close needs an extension of at least one minute.';
    } else if (schedule.limitEnabled && !(parseInt(schedule.extensionLimit, 10) > 0)) {
      errors.general = 'Set a positive extension limit, or allow unlimited extensions.';
    }
  }
  return errors;
}

export function validateParticipation(participation: ParticipationState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (participation.minimumEnabled && !(parseInt(participation.minimumCount, 10) >= 2)) {
    errors.general = 'Minimum participants: an auction needs at least 2.';
  }
  return errors;
}

/** The winning-price rule can only work when there is a reserve to fall back on. */
export function awardNeedsReserve(award: AwardState): boolean {
  const kth = parseInt(award.winnerPriceKth, 10) || 1;
  return kth > 1;
}

export function validateAward(award: AwardState, basics: BasicsState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (awardNeedsReserve(award) && !basics.reserveEnabled) {
    errors.general =
      'Winning price: the 2nd-best bid rule needs a reserve price. Set one in Basics and unit.';
  }
  if (award.confirmation === 'MANUAL' && !(parseInt(award.confirmDays, 10) >= 1)) {
    errors.confirmDays = 'Allow at least 1 day to confirm the result.';
  }
  return errors;
}

/** Validates one setup step. Used by the shared "Next" action. */
export function validateStep(
  step: number,
  state: WizardState,
  options: { published?: boolean; savedBasics?: BasicsState } = {},
): Record<string, string> {
  switch (step) {
    case 1:
      return validateBasics(state.basics, options.savedBasics);
    case 2:
      return validateOffer(state.offer);
    case 3: {
      const errors = validateSchedule(state.schedule, {
        allowPastStart: options.published,
        softClose: state.offer.mechanism === 'OPEN',
        timeZone: state.basics.timeZone,
      });
      if (!options.published && state.offer.mechanism !== 'OPEN') {
        errors.general = SCHEDULE_OPEN_ONLY;
      }
      return errors;
    }
    case 4:
      return validateParticipation(state.participation);
    case 5: {
      // The reserve issue is fixed in Basics, so it doesn't block leaving Award.
      const errors = validateAward(state.award, state.basics);
      delete errors.general;
      return errors;
    }
    default:
      return {};
  }
}

export type IssueSeverity = 'must-fix' | 'check';

export interface ReviewIssue {
  id: string;
  /** Wizard step the issue belongs to. */
  step: number;
  /** Name shown under the issue ("Basics and unit"). */
  scope: string;
  severity: IssueSeverity;
  message: string;
  /** Step the "Go to" action opens — usually the same as `step`, but the reserve
   *  issue lives in Basics even though it is raised from Award. */
  goto: number;
  /** Element id of the block on that step where it's fixed; "Show" scrolls there. */
  anchor?: string;
}

/** Ids of blocks issues can point at, shared by validation and the step screens. */
export const ISSUE_ANCHOR = {
  mechanism: 'offer-mechanism',
  priceProgression: 'price-progression',
  withdrawal: 'offer-withdrawal',
  stepsBeforeAuction: 'steps-before-auction',
} as const;

function biddingMinutes(schedule: ScheduleState): number {
  const start = new Date(schedule.startTime).getTime();
  const end = new Date(endTimeFor(schedule)).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 60000));
}

/** Every blocking and advisory issue in the current wizard state. Shared by the
 *  step rail, the before-you-publish card, each step's "In this section" list
 *  and the review screen. */
export function collectIssues(
  state: WizardState,
  { published = false }: { published?: boolean } = {},
): ReviewIssue[] {
  const issues: ReviewIssue[] = [];
  const add = (
    step: number,
    severity: IssueSeverity,
    message: string,
    goto = step,
    anchor?: string,
  ): void => {
    issues.push({
      id: `${step}-${issues.length}`,
      step,
      scope: STEP_LABELS[step] ?? 'Auction',
      severity,
      message,
      goto,
      ...(anchor ? { anchor } : {}),
    });
  };
  const forward = state.basics.direction === 'FORWARD';

  const basics = validateBasics(state.basics);
  if (basics.title) add(1, 'must-fix', 'Add an auction title.');
  if (basics.unitName) add(1, 'must-fix', basics.unitName);
  if (basics.items) add(1, 'must-fix', basics.items);
  if (basics.openingPrice) {
    add(1, 'must-fix', `Set the ${forward ? 'opening' : 'starting'} price.`);
  }
  if (basics.reserveAmount) add(1, 'must-fix', basics.reserveAmount);

  const offer = validateOffer(state.offer);
  if (offer.windows) {
    add(2, 'must-fix', `Price progression: ${offer.windows}`, 2, ISSUE_ANCHOR.priceProgression);
  }
  if (state.offer.mechanism === 'SEALED') {
    // The API has no way to store a sealed auction yet (no policy type and no
    // protocol field), so publishing one would quietly run it as open bidding.
    add(
      2,
      'must-fix',
      'Sealed auctions can’t be published yet: the server doesn’t support them. Choose Open or Clock.',
      2,
      ISSUE_ANCHOR.mechanism,
    );
  }
  if (state.offer.mechanism === 'OPEN' && state.offer.windows.length > 1) {
    const used = state.offer.windows
      .slice(0, -1)
      .reduce((total, window) => total + windowMinutes(window.duration), 0);
    const open = biddingMinutes(state.schedule);
    if (open > 0 && used >= open) {
      const last = state.offer.windows.length;
      add(
        2,
        'check',
        `Windows 1 to ${last - 1} add up to ${used} min, but bidding is open for ${open} min. Window ${last} would never run.`,
        2,
        ISSUE_ANCHOR.priceProgression,
      );
    }
  }

  const schedule = validateSchedule(state.schedule, {
    allowPastStart: published,
    softClose: state.offer.mechanism === 'OPEN',
    timeZone: state.basics.timeZone,
  });
  if (!published && state.offer.mechanism === 'CLOCK') {
    add(3, 'must-fix', SCHEDULE_OPEN_ONLY, 2, ISSUE_ANCHOR.mechanism);
  }
  if (schedule.startTime) add(3, 'must-fix', 'Set a start time in the future.');
  if (schedule.endTime) add(3, 'must-fix', schedule.endTime);
  if (schedule.general) add(3, 'must-fix', schedule.general);

  const participation = validateParticipation(state.participation);
  if (participation.general) add(4, 'must-fix', participation.general);

  const award = validateAward(state.award, state.basics);
  if (award.general) add(5, 'must-fix', award.general, 1);
  if (award.confirmDays) add(5, 'must-fix', award.confirmDays);

  return issues;
}

export function issuesByStep(issues: ReviewIssue[]): Record<number, ReviewIssue[]> {
  return issues.reduce<Record<number, ReviewIssue[]>>((acc, issue) => {
    acc[issue.step] = [...(acc[issue.step] ?? []), issue];
    return acc;
  }, {});
}
