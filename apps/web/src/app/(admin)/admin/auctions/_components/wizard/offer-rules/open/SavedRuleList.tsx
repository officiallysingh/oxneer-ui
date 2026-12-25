import type { ClockMove } from '../../../../_lib/wizard/clock';
import { savedRuleSummary } from '../../../../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';

/** What the saved rules are shown with: the currency, and how the auction they belong to runs. */
export interface RulesSurroundings {
  symbol: string;
  /** The auction runs on a clock: its rules are clock rules, and an open auction's do not apply. */
  isClocked: boolean;
  /** Which way a clock rule moves the price. */
  move: ClockMove;
}

export const listLabelOf = (isClocked: boolean): string =>
  isClocked ? 'Clock rules' : 'Price rules';

/** The saved rules as a list alone: of a published auction, or where they are not changed. */
export function SavedRuleList({
  rules,
  symbol,
  isClocked,
  move,
}: RulesSurroundings & { rules: PriceWindow[] }) {
  const lastIndex = rules.length - 1;
  return (
    <ol
      aria-label={listLabelOf(isClocked)}
      className="divide-y divide-border rounded-md border border-border"
    >
      {rules.map((rule, index) => (
        <li key={rule.id} className="flex flex-wrap items-baseline gap-x-3 px-3 py-2 text-sm">
          <span className="text-xs font-semibold text-muted-foreground">Rule {index + 1}</span>
          <span className="text-foreground">
            {savedRuleSummary(rule, symbol, index === lastIndex, move)}
          </span>
        </li>
      ))}
    </ol>
  );
}
