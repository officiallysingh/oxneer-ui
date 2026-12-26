/**
 * The history of an auction or of one of its parts, as a person reads it: one entry for each
 * save, with who made it and when, and a line for each thing it changed (auctioneer.md, "Audit
 * logs"). The backend answers the changes as its audit library writes them: whole values before
 * and after, lists compared by position, ids beside names. This file words them.
 */
import { commitKeyOf, type AuditChange } from '@oxneer/api';

import { causeInWords, type StatusDetails } from '@/lib/auction/status';
import { formatDateTime, formatDuration } from '@/lib/format';

export interface HistoryLine {
  key: string;
  /** What changed: "Title", "Settings · Entry close", "Stage 1 · Schedule · Start time". */
  label: string;
  /**
   * `set`: a first value (only `after`). `changed`: from `before` to `after`, either of which can
   * be nothing. `added` and `removed`: an element of a list. `created` and `deleted`: the record.
   */
  kind: 'created' | 'deleted' | 'set' | 'changed' | 'added' | 'removed';
  before: string | null;
  after: string | null;
}

export interface HistoryEntry {
  key: string;
  /** The moment of the save, with its offset. */
  at: string;
  /** The username that saved; `system` for the platform's own jobs. */
  author: string;
  byThePlatform: boolean;
  lines: HistoryLine[];
}

/** The platform's jobs (the start, the close, a lapse) write under this name. */
const PLATFORM = 'system';

/** Names that read better than the property's own. Anything else is the property's name in words. */
const LABELS: Record<string, string> = {
  stages: 'Stage',
  stagePolicies: 'Policies',
  workflow: 'Steps',
  unit: 'Item',
  subCategories: 'Sub-categories',
  accessibility: 'Access',
  tncText: 'Terms text',
  tncBlobId: 'Terms document',
};

/** Never worth a line: ids, a stage's number (its label says it), and what is said elsewhere. */
const TECHNICAL = new Set(['id', 'cdoId', 'icon', 'policyIds', 'number']);
/** A status carries since when and by whom it stands: the entry itself says both. */
const SAID_BY_THE_ENTRY: Record<string, readonly string[]> = { status: ['changedAt', 'changedBy'] };

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const DURATION = /^P(?=\d|T\d)(\d+D)?(T(\d+H)?(\d+M)?(\d+(\.\d+)?S)?)?$/;

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNothing(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

/** `entryClose` is "Entry close", `SOFT_CLOSE_POLICY` "Soft close policy". */
function inWords(name: string): string {
  const words = name
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function labelOf(property: string): string {
  return LABELS[property] ?? inWords(property);
}

/** A named value of the backend, `{"LIVE": "Live"}`: its label. */
function labelledOf(value: unknown): string | null {
  if (!isFields(value)) return null;
  const entries = Object.entries(value);
  if (entries.length !== 1) return null;
  const [name, label] = entries[0] as [string, unknown];
  return /^[A-Z][A-Z0-9_]*$/.test(name) && typeof label === 'string' ? label : null;
}

/** A part of the auction named by reference, `{cdoId, typeName}`: its kind in words. */
function referredOf(value: unknown): string | null {
  if (!isFields(value) || typeof value.typeName !== 'string' || !('cdoId' in value)) return null;
  // The one kind whose name is an abbreviation: `TNC_FORM_STEP`.
  return inWords(value.typeName).replace(/^Tnc\b/, 'Terms and conditions');
}

/** Something with a name of its own: a category, a listing. */
function namedOf(value: unknown): string | null {
  return isFields(value) && typeof value.name === 'string' && 'id' in value ? value.name : null;
}

/**
 * Why an auction was cancelled or failed is stored as a bare name (`MANUAL`): said in the words
 * the header uses. A name this app does not know is shown as it is.
 */
function causeInItsWords(cause: string): string {
  const ofACancellation = { status: 'CANCELLED', cause, reason: null } as StatusDetails;
  const ofAFailure = { status: 'FAILED', cause, reason: null } as StatusDetails;
  return causeInWords(ofACancellation) ?? causeInWords(ofAFailure) ?? cause;
}

/** A value that is one thing to a reader, in words; undefined for one with parts to go into. */
function wordOf(value: unknown, zone: string): string | undefined {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (INSTANT.test(value)) return formatDateTime(value, zone);
    if (DURATION.test(value)) return formatDuration(value);
    return value;
  }
  return labelledOf(value) ?? referredOf(value) ?? undefined;
}

/** A list whose every element is one thing to a reader: said in one line. */
function wordsOfList(list: unknown[], zone: string): string | undefined {
  const words = list.map((one) => wordOf(one, zone) ?? namedOf(one) ?? undefined);
  return words.every((word) => word !== undefined) ? words.join(', ') : undefined;
}

/** Every leaf of a value in words, by its path. Nothing, ids and what is said elsewhere are left out. */
function leavesOf(value: unknown, zone: string, path: string[], leaves: Map<string, string>): void {
  if (isNothing(value)) return;
  const key = path.join(' · ');

  const word = wordOf(value, zone);
  if (word !== undefined) return void leaves.set(key, word);

  if (Array.isArray(value)) {
    if (value.length === 0) return;
    const words = wordsOfList(value, zone);
    if (words !== undefined) return void leaves.set(key, words);
    value.forEach((one, index) => leavesOf(one, zone, [...path, String(index + 1)], leaves));
    return;
  }
  if (!isFields(value)) return;

  for (const [name, part] of Object.entries(value)) {
    if (TECHNICAL.has(name) || /Ids?$/.test(name)) continue;
    if (name === 'cause' && typeof part === 'string') {
      leaves.set([...path, labelOf(name)].join(' · '), causeInItsWords(part));
      continue;
    }
    // A value's kind says what the value is: "Entry close", not "Entry close · Type".
    const isKindOfParent = name === 'type' && path.length > 0;
    leavesOf(part, zone, isKindOfParent ? path : [...path, labelOf(name)], leaves);
  }
}

interface Wording {
  zone: string;
  /** Leaves of this value that the entry itself says: left out. */
  saidByTheEntry: readonly string[];
}

function leaves(value: unknown, label: string, wording: Wording): Map<string, string> {
  const found = new Map<string, string>();
  const kept = isFields(value)
    ? Object.fromEntries(
        Object.entries(value).filter(([name]) => !wording.saidByTheEntry.includes(name)),
      )
    : value;
  leavesOf(kept, wording.zone, [label], found);
  return found;
}

type Line = Omit<HistoryLine, 'key'>;

/** What differs between two values, leaf by leaf. `isFirst`: there was no value before. */
function differences(
  before: unknown,
  after: unknown,
  label: string,
  wording: Wording,
  isFirst: boolean,
): Line[] {
  const was = leaves(before, label, wording);
  const is = leaves(after, label, wording);
  const paths = [...new Set([...is.keys(), ...was.keys()])];

  return paths.flatMap((path): Line[] => {
    const old = was.get(path) ?? null;
    const now = is.get(path) ?? null;
    if (old === now) return [];
    if (isFirst) return [{ label: path, kind: 'set', before: null, after: now }];
    return [{ label: path, kind: 'changed', before: old, after: now }];
  });
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** What tells one element of a list from another: its id, its number, or itself. */
function identityOf(element: unknown): string {
  if (!isFields(element)) return JSON.stringify(element);
  const id = element.cdoId ?? element.id ?? element.number;
  return id === undefined ? JSON.stringify(element) : String(id);
}

/** A numbered part of the record (a stage): it has no name, so its own leaves are said. */
function isNumberedPart(element: unknown): element is Fields & { number: number } {
  return isFields(element) && typeof element.number === 'number' && !('id' in element);
}

/**
 * What a changed list means. The backend compares by position, so a policy added in the middle
 * reads as "the second became the third": here the two lists are compared by what each element
 * is.
 */
function listDifferences(change: AuditChange, label: string, wording: Wording): Line[] {
  const before = listOf(change.left);
  const after = listOf(change.right);
  const was = new Map(before.map((one) => [identityOf(one), one]));
  const is = new Map(after.map((one) => [identityOf(one), one]));
  const lines: Line[] = [];
  const nameOfElement = (one: unknown) =>
    wordOf(one, wording.zone) ?? namedOf(one) ?? JSON.stringify(one);

  for (const [identity, old] of was) {
    if (is.has(identity)) continue;
    if (isNumberedPart(old)) {
      lines.push(...differences(old, null, `${label} ${old.number}`, wording, false));
    } else {
      lines.push({ label, kind: 'removed', before: nameOfElement(old), after: null });
    }
  }
  for (const [identity, now] of is) {
    const old = was.get(identity);
    if (isNumberedPart(now)) {
      const partLabel = `${label} ${now.number}`;
      lines.push(...differences(old ?? null, now, partLabel, wording, old === undefined));
    } else if (old === undefined) {
      lines.push({ label, kind: 'added', before: null, after: nameOfElement(now) });
    } else {
      lines.push(...differences(old, now, `${label} · ${nameOfElement(now)}`, wording, false));
    }
  }
  return lines;
}

const LIST_CHANGES = ['ListChange', 'SetChange', 'ArrayChange'];

function linesOfChange(change: AuditChange, zone: string): Line[] {
  if (change.type === 'NewObject') {
    return [{ label: 'Created', kind: 'created', before: null, after: null }];
  }
  if (change.type === 'ObjectRemoved') {
    return [{ label: 'Deleted', kind: 'deleted', before: null, after: null }];
  }
  const property = change.propertyName ?? '';
  if (TECHNICAL.has(property)) return [];

  const label = labelOf(property);
  const wording: Wording = { zone, saidByTheEntry: SAID_BY_THE_ENTRY[property] ?? [] };
  const isFirst = change.type === 'InitialValueChange';
  const lines = LIST_CHANGES.includes(change.type)
    ? listDifferences(change, label, wording)
    : differences(change.left, change.right, label, wording, isFirst);

  if (lines.length > 0 || isFirst) return lines;
  // Nothing a reader would see differs, or the change is of a kind not worded here. A stage whose
  // policies changed is said by the list of policies, which changes in the same save.
  return [{ label, kind: 'changed', before: null, after: null }];
}

function saysNothing(line: Line): boolean {
  return line.kind === 'changed' && line.before === null && line.after === null;
}

/**
 * A stage's change that only repeats what the list of policies says in the same save. Any other
 * change this file has no words for stays, named by its property: a history hides nothing.
 */
function isSaidByThePolicies(line: Line, all: readonly Line[]): boolean {
  const isOfAStage = saysNothing(line) && line.label === labelOf('stages');
  return isOfAStage && all.some((other) => other.label === labelOf('stagePolicies'));
}

/**
 * Each change once. Pages of the history are counted from the newest save, so a save recorded
 * after the first page was read moves every later page and the next one repeats what was shown.
 */
function withoutRepeats(changes: readonly AuditChange[]): AuditChange[] {
  const seen = new Set<string>();
  return changes.filter((change) => {
    const written = JSON.stringify(change);
    if (seen.has(written)) return false;
    seen.add(written);
    return true;
  });
}

/** In the save that created the record nothing was there before: every value is a first one. */
function asFirstValue(line: Line): Line {
  return line.kind === 'changed' && line.before === null ? { ...line, kind: 'set' } : line;
}

/** The changes as entries, one for each save, in the order the backend answers: the newest first. */
export function historyEntriesOf(changes: readonly AuditChange[], zone: string): HistoryEntry[] {
  const byCommit = new Map<string, AuditChange[]>();
  for (const change of withoutRepeats(changes)) {
    const key = commitKeyOf(change);
    byCommit.set(key, [...(byCommit.get(key) ?? []), change]);
  }

  return [...byCommit.entries()].map(([key, ofCommit]) => {
    const { author, commitDateInstant } = (ofCommit[0] as AuditChange).commitMetadata;
    const all = ofCommit.flatMap((change) => linesOfChange(change, zone));
    const isCreation = all.some((line) => line.kind === 'created');
    const lines = all
      .filter((line) => !isSaidByThePolicies(line, all))
      .map((line) => (isCreation ? asFirstValue(line) : line));
    return {
      key,
      at: commitDateInstant,
      author,
      byThePlatform: author === PLATFORM,
      lines: lines.map((line, index) => ({ ...line, key: `${key}#${index}` })),
    };
  });
}
