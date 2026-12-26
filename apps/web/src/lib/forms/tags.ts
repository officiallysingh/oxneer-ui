/** The backend's rule for the tags of a record: the words a search finds it by. */
import { z } from 'zod';

const TAG_PATTERN = /^[a-zA-Z0-9]+( [a-zA-Z0-9]+)*$/;
export const TAG_MIN_LENGTH = 2;
export const TAG_MAX_LENGTH = 10;

/** `most` tags, each 2 to 10 letters or digits with its words one space apart. */
export function tagsRule(most: number) {
  return z.array(z.string()).superRefine((tags, context) => {
    const problem = tagsProblem(tags, most);
    if (problem) context.addIssue({ code: 'custom', message: problem });
  });
}

/** What is wrong with the tags, naming those the backend would refuse. Null when nothing is. */
export function tagsProblem(tags: readonly string[], most: number): string | null {
  if (tags.length > most) return `${most} tags at most`;
  const refused = tags.filter(
    (tag) => tag.length < TAG_MIN_LENGTH || tag.length > TAG_MAX_LENGTH || !TAG_PATTERN.test(tag),
  );
  if (refused.length === 0) return null;
  const named = new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(
    refused.map((tag) => `“${tag}”`),
  );
  return `${named} cannot be ${refused.length === 1 ? 'a tag' : 'tags'}: a tag takes ${TAG_MIN_LENGTH} to ${TAG_MAX_LENGTH} letters or digits, its words one space apart`;
}
