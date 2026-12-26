/**
 * The template whose sheet is open once a delete has finished. A delete takes a moment, and the
 * person may have opened another template meanwhile: only the deleted one's sheet closes.
 */
export function shownAfterDeleteOf<Shown extends { id: string }>(
  deleted: { id: string },
  shown: Shown | null,
): Shown | null {
  return shown?.id === deleted.id ? null : shown;
}
