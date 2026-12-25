/**
 * The setup's version as the backend tags it: a count in quotes (`"7"`), one more with every
 * change of the setup.
 */

/** The count a version tag carries, or null when it is not a count. */
function countOf(etag: string): number | null {
  const count = /^(?:W\/)?"(\d+)"$/.exec(etag)?.[1];
  return count === undefined ? null : Number(count);
}

/**
 * Whether `answered` is the version right after `held`: nothing else was saved in between.
 *
 * A change that takes no `If-Match` (an upload or a delete of a file) is not checked against the
 * version the wizard holds, and still answers the setup's next version. Had a colleague saved
 * before it, that version would stand for their change as well, and the wizard's next save would
 * overwrite it unseen (BF-20-13). A tag that is no count cannot be told apart: it counts as the
 * next one, which is what the integration guide says to do with every answer.
 */
export function followsDirectly(held: string, answered: string): boolean {
  const before = countOf(held);
  const after = countOf(answered);
  if (before === null || after === null) return true;
  return after === before + 1;
}
