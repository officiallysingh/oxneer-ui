/**
 * What the screen shows of an evaluation: the platform's own words for a rule or a step
 * (setup.md, "Later edits: policies and workflow steps"). Nothing here is written by the screen.
 */
import type { Evaluation } from '@oxneer/api';

export interface Described {
  /** One line on what it does in this auction. */
  line: string | null;
  /** What it means for the auction and its participants, in full. */
  text: string | null;
  /** What the platform says besides: each head of a payment, and the deadline in words. */
  notes: string[];
}

/** A text of an answer, or null where there is none: not every `result` is the text its type says. */
function textOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.trim() === '' ? null : value.trim();
}

function describedOrNothing(described: Described): Described | null {
  const saysSomething = described.line || described.text || described.notes.length > 0;
  return saysSomething ? described : null;
}

/** A policy in the platform's words, or null where it says nothing. */
export function describedPolicy(evaluation: Evaluation | null): Described | null {
  if (!evaluation) return null;
  return describedOrNothing({
    line: textOf(evaluation.result),
    text: textOf(evaluation.description),
    notes: [],
  });
}

/** The heads of a payment in the platform's words: what each comes to and what becomes of it. */
function headNotesOf(details: Record<string, unknown>): string[] {
  const notes: string[] = [];
  for (const [name, value] of Object.entries(details)) {
    if (typeof value !== 'object' || value === null) continue;
    const head = value as { amount?: unknown; terms?: unknown };
    const amount = textOf(head.amount);
    if (!amount) continue;
    const terms = textOf(head.terms);
    notes.push(terms ? `${name}: ${amount}. ${terms}` : `${name}: ${amount}`);
  }
  return notes;
}

/**
 * A step in the platform's words, or null where it says nothing. Of a payment the heads are
 * shown and its `description` is not: there it says how the evaluation went ("Payment Heads
 * evaluated", "Couldn't determine Payment Heads"), not what the step means (BF-20-27).
 */
export function describedStep(evaluation: Evaluation | null): Described | null {
  if (!evaluation) return null;
  const details = evaluation.details ?? {};
  const heads = headNotesOf(details);
  const deadline = textOf(details.deadlineDescription);
  return describedOrNothing({
    line: textOf(evaluation.result),
    text: heads.length > 0 ? null : textOf(evaluation.description),
    notes: deadline ? [...heads, deadline] : heads,
  });
}
