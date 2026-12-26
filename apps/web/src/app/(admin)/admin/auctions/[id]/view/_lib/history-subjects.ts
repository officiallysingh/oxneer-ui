/**
 * Whose history the History tab can show: the auction's own, and that of each of its parts, which
 * the backend keeps apart (a changed step is listed under the step only).
 */
import type { AuctionPolicy, AuditedRecord, Step } from '@oxneer/api';

export interface HistorySubject {
  /** Kind and id together: what the picker holds. */
  key: string;
  record: AuditedRecord;
  id: string;
  name: string;
  /** The heading it stands under in the picker; none for the auction itself. */
  group: 'Item' | 'Policies' | 'Steps' | null;
}

/** The parts a viewer may read the history of. One the viewer may not is left out by the caller. */
export interface HistoryParts {
  steps?: readonly Step[];
  policies?: readonly AuctionPolicy[];
  unit?: { id?: string | null; name: string } | null;
}

function subject(
  record: AuditedRecord,
  id: string,
  name: string,
  group: HistorySubject['group'],
): HistorySubject {
  return { key: `${record}:${id}`, record, id, name, group };
}

export function auctionItself(auctionId: string): HistorySubject {
  return subject('auction', auctionId, 'The auction', null);
}

/** A policy, and under a price progression policy each of its price rule policies. */
function subjectsOfPolicy(policy: AuctionPolicy): HistorySubject[] {
  if (!policy.id) return [];
  const name = policy.name ?? 'Policy';
  const rules = 'policies' in policy && Array.isArray(policy.policies) ? policy.policies : [];
  return [
    subject('policy', policy.id, name, 'Policies'),
    ...rules.flatMap((rule) =>
      rule.id ? [subject('policy', rule.id, `${name} › ${rule.name ?? 'Rule'}`, 'Policies')] : [],
    ),
  ];
}

/** Everything whose history can be chosen, the auction first. */
export function historySubjectsOf(auctionId: string, parts: HistoryParts): HistorySubject[] {
  const { unit } = parts;
  return [
    auctionItself(auctionId),
    ...(unit?.id ? [subject('unit', unit.id, unit.name, 'Item')] : []),
    ...(parts.policies ?? []).flatMap(subjectsOfPolicy),
    ...(parts.steps ?? []).flatMap((step) =>
      step.id ? [subject('step', step.id, step.name ?? 'Step', 'Steps')] : [],
    ),
  ];
}

/** The chosen subject; the auction itself when the choice is not among what is offered. */
export function subjectOfKey(
  subjects: readonly HistorySubject[],
  key: string | null,
): HistorySubject {
  const chosen = subjects.find((one) => one.key === key) ?? subjects[0];
  if (!chosen) throw new Error('The history has nothing to show: the auction itself is missing.');
  return chosen;
}
