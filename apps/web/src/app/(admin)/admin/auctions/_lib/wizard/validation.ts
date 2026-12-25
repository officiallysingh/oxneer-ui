import type { BasicsState } from './types';
import { auctioneersProblem } from './auctioneers';
import { reserveProblem } from './reserve';
import { subCategoriesProblem } from './subCategories';
import { unitProblems } from './unit';
import { MAX_TAGS, startEmailProblem, tagProblem } from './basics';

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

  const subCategories = subCategoriesProblem(basics.subCategories);
  if (subCategories) errors.subCategories = subCategories;

  Object.assign(errors, unitProblems(basics, basics.direction === 'FORWARD'));
  const reserve = reserveProblem(basics);
  if (reserve) errors.reserveAmount = reserve;

  return errors;
}
