/** The edits of a list the editor makes. Each answers a new list. */

export function replacedAt<Item>(items: readonly Item[], index: number, item: Item): Item[] {
  return items.map((existing, position) => (position === index ? item : existing));
}

export function removedAt<Item>(items: readonly Item[], index: number): Item[] {
  return items.filter((_, position) => position !== index);
}

/** The item one place up (-1) or down (1). The list as it is when there is no such place. */
export function movedBy<Item>(items: readonly Item[], index: number, by: -1 | 1): Item[] {
  const target = index + by;
  if (target < 0 || target >= items.length) return [...items];
  const moved = [...items];
  [moved[index], moved[target]] = [moved[target]!, moved[index]!];
  return moved;
}
