/**
 * What a person typed into a form, told apart from what the form was filled with. When the
 * auction is read again under a form that stays open (a reload that keeps what was typed), each
 * value the person did not touch must become the one read: a later save sends what differs from
 * what the backend holds, and would otherwise send an old value over a colleague's change.
 */

const sameValue = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

/** The fields whose value is no longer the saved one: the person changed them. */
export function typedKeysOf<Values extends object>(typed: Values, saved: Values): (keyof Values)[] {
  return (Object.keys(typed) as (keyof Values)[]).filter(
    (key) => !sameValue(typed[key], saved[key]),
  );
}

/** What was read, with what the person typed put back on top of it. */
export function keepingTyped<Values extends object>(
  typed: Values,
  saved: Values,
  read: Values,
): Values {
  const kept = { ...read };
  for (const key of typedKeysOf(typed, saved)) kept[key] = typed[key];
  return kept;
}
