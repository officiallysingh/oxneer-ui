/**
 * The line a saved rule or step is listed with on its setup screen: the setup summary's short
 * sentence about it, the one "Review and publish" shows (setup.md, "Screen 6: Review and publish
 * (the setup summary)"). The words are the platform's: it names the offer by the auction's
 * direction and writes amounts and times its own way, and no screen writes them a second time.
 */
import type { AuctionSetupSummary } from '@oxneer/api';

/** The summary's sentence of every saved rule and step, by the id of the rule or step. */
export function savedLinesOf(
  summary: AuctionSetupSummary | undefined,
): ReadonlyMap<string, string> {
  const lines = new Map<string, string>();
  for (const step of Object.values(summary?.steps ?? {})) {
    for (const point of step?.points ?? []) {
      const text = point.text?.trim();
      if (point.id && text) lines.set(point.id, text);
    }
  }
  return lines;
}

/**
 * What the question before a removal says: the rule in the platform's line, then what follows
 * without it. Without the line (the summary was not read) the question still says what follows.
 */
export function withSavedLine(line: string | null, afterwards: string): string {
  return line ? `${line}. ${afterwards}` : afterwards;
}
