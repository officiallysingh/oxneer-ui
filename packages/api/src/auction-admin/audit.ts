/**
 * The history of an auction and of its parts: who changed what and when (auctioneer.md, "Audit
 * logs"). Each kind of record has its own address and its own audit permission, and a record's
 * history stays readable after the record was deleted.
 */
import type { Api } from '../client';
import { dataOf } from '../versioned';

/** Who made a change and when. */
export interface AuditCommit {
  /** A username; the platform's own jobs write as `system`. */
  author: string;
  /** The moment in the caller's zone, with its offset. */
  commitDateInstant: string;
  /** The same moment in UTC, without an offset. */
  commitDate?: string;
  /** Every change of one save has the same id. Too large a number to be exact here: compare, never show. */
  id: { majorId: number; minorId: number };
}

/** One element of a changed list or set that differs. */
export interface AuditElementChange {
  index?: number | null;
  leftValue?: unknown;
  rightValue?: unknown;
  addedValue?: unknown;
  removedValue?: unknown;
}

/**
 * One change as the backend's audit library (JaVers) writes it. `type` is `NewObject`,
 * `InitialValueChange` (a property's first value), `ValueChange`, `ReferenceChange`,
 * `ListChange`, `SetChange`, `ObjectRemoved`, or a kind this client does not know yet.
 */
export interface AuditChange {
  type: string;
  /** Absent for `NewObject` and `ObjectRemoved`: they are about the record itself. */
  propertyName?: string | null;
  left?: unknown;
  right?: unknown;
  /** Of a changed list or set: one entry per element that differs. */
  changes?: AuditElementChange[] | null;
  commitMetadata: AuditCommit;
}

export interface AuditQuery {
  /** Counted in commits (saves), not in changes: one save can change several properties. */
  page?: number;
  size?: number;
  /** Only the changes of this username; `system` for the platform's own. */
  author?: string;
  /** Both inclusive, with an offset. */
  fromDateTime?: string;
  tillDateTime?: string;
}

/** The kinds of record that keep a history, each read with its own audit permission. */
export type AuditedRecord = 'auction' | 'policy' | 'step' | 'unit';

/**
 * The changes of one record, the newest first. Needs the audit permission of its kind
 * (`auctions.basic.audit`, `auctions.policies.audit`, `auctions.workflow.audit`,
 * `auctions.units.audit`). The id must be of that kind: another is a 404 of the kind
 * (`policy-not-found` for an auction's id). A page behind the end is an empty list.
 */
export async function listAuditLog(
  api: Api,
  record: AuditedRecord,
  id: string,
  query: AuditQuery = {},
): Promise<AuditChange[]> {
  const params = { path: { id }, query };
  const answer = await readOf(api, record, params);
  // The OpenAPI document describes an object (`Changes`, the library's class); the backend
  // answers the list of changes itself (BF-30-06).
  return dataOf(answer) as unknown as AuditChange[];
}

function readOf(
  api: Api,
  record: AuditedRecord,
  params: { path: { id: string }; query: AuditQuery },
) {
  switch (record) {
    case 'auction':
      return api.GET('/api/v1/auctions/{id}/audit-logs', { params });
    case 'policy':
      return api.GET('/api/v1/auctions/policies/{id}/audit-logs', { params });
    case 'step':
      return api.GET('/api/v1/auctions/workflow/steps/{id}/audit-logs', { params });
    case 'unit':
      return api.GET('/api/v1/auctions/units/{id}/audit-logs', { params });
  }
}

/** What tells one commit from another within an answer. */
export function commitKeyOf(change: AuditChange): string {
  const { id, commitDateInstant, author } = change.commitMetadata;
  return `${id.majorId}.${id.minorId}|${commitDateInstant}|${author}`;
}

/**
 * How many commits an answer holds. A page is counted in commits, so an answer with fewer than
 * were asked for is the last page.
 */
export function commitsIn(changes: readonly AuditChange[]): number {
  return new Set(changes.map(commitKeyOf)).size;
}
