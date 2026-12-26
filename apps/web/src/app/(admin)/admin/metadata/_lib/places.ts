/** Places in a definition while it is edited: the id of the field there, and what a person calls it. */
import type { PropertyDraft } from './property-draft';

/** The DOM id of the field at a place (`properties.0.name`): what the summary of a refused form links to. */
export function fieldIdOf(path: string): string {
  return `field-${path.replace(/[.[\]]+/g, '-')}`;
}

/**
 * The fields a place lies in, outermost first, as their labels: "Display › Size" for
 * `['properties', 1, 'properties', 0, 'name']`. A field without a label goes by its number.
 */
export function fieldTrailOf(drafts: readonly PropertyDraft[], path: readonly (string | number)[]) {
  const trail: string[] = [];
  let beside: readonly PropertyDraft[] = drafts;
  let field: PropertyDraft | undefined;

  for (let index = 0; index < path.length; index += 1) {
    const part = path[index];
    const next = path[index + 1];
    if (part === 'properties' && typeof next === 'number') {
      field = beside[next];
      if (!field) break;
      trail.push(field.label.trim() || field.name.trim() || `Field ${next + 1}`);
      beside = field.properties;
    } else if (part === 'items' && field?.items) {
      // The fields of a list of groups are those of each entry.
      beside = field.items.properties;
    }
  }
  return trail.join(' › ');
}
