/**
 * Names for the generated types the UI works with. A type is named here when a screen or an
 * endpoint function uses it; everything else is reached through `Schemas`.
 */
import type { components, operations, paths } from './generated/schema';
import type { NameOf } from './wire';

export type { operations, paths };
export type Schemas = components['schemas'];

/** An auction as a read answers it, single or in a list. */
export type Auction = Schemas['SimpleAuctionVM'];
export type AuctionStatus = Schemas['AuctionStatus'];
/** `'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'LIVE' | …`: the ten statuses of an auction. */
export type AuctionStatusName = NameOf<AuctionStatus['type']>;

/**
 * A policy or a step in an answer; narrow it with `isKind`. A request has its own types: a step is
 * `Schemas['StepRQ']`, and each policy has its request form (`Schemas['SoftClosePolicyInput']`), with
 * the kind as a plain name and without what the backend fills in.
 */
export type Policy = Schemas['Policy'];
export type Step = Schemas['Step'];

/** The body of every failed call. */
export type ProblemDetails = Schemas['ProblemDetails'];
/** What every create, change and action answers. */
export type WriteAnswer = Schemas['WriteAnswer'];
