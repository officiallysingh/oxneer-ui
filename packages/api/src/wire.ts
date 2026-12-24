/**
 * How the backend writes values on the wire, and the helpers that read them. The UI keeps the wire
 * form: nothing is converted on arrival.
 */
import type { components } from './generated/schema';

/** An enum as an answer writes it: one entry, the name and its label, e.g. `{"LIVE": "Live"}`. */
export type Labelled<Name extends string> = Name extends string
  ? { readonly [K in Name]: string }
  : never;

/** The names a labelled enum can have: `NameOf<AuctionStatus['type']>` is `'DRAFT' | 'LIVE' | …`. */
export type NameOf<Value> = Value extends unknown ? keyof Value & string : never;

/** The name of a labelled enum: `LIVE` of `{"LIVE": "Live"}`. */
export function nameOf<Name extends string>(value: Labelled<Name>): Name {
  return Object.keys(value)[0] as Name;
}

/** The label of a labelled enum, as the backend words it: `Live` of `{"LIVE": "Live"}`. */
export function labelOf<Name extends string>(value: Labelled<Name>): string {
  return Object.values(value)[0] as string;
}

/** The kinds the members of a family can have, e.g. `KindOf<Policy>` is `'SOFT_CLOSE_POLICY' | …`. */
export type KindOf<T extends { type: unknown }> = T extends { type: infer Kind }
  ? Kind extends string
    ? Kind
    : Kind extends object
      ? keyof Kind & string
      : never
  : never;

/**
 * Narrows a member of a family (a policy, a step, a unit, an offer option) to the subtype its
 * `type` names. An answer writes `type` as a labelled enum, a request as the name alone.
 */
export function isKind<T extends { type: unknown }, K extends KindOf<T>>(
  value: T,
  kind: K,
): value is Extract<T, { type: Labelled<K> | K }> {
  const type = value.type;
  if (typeof type === 'string') return type === kind;
  return Object.keys(type as object)[0] === kind;
}

/** Where a page stands in its list: page number, page size, totals. */
export type PageMeta = components['schemas']['PageMetaData'];

/** One page of a list, as every list call answers it. */
export interface Page<Item> {
  content: Item[];
  page: PageMeta;
}
