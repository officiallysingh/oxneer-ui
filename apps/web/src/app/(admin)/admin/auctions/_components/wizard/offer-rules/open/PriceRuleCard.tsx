'use client';

import { priceRuleSummary } from '../../../../_lib/wizard/offer-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { RuleCardFrame } from '../RuleCardFrame';
import { PriceRuleFields } from './PriceRuleFields';

/** One price rule of an open auction in the first save's list. */
export function PriceRuleCard({
  rule,
  index,
  count,
  symbol,
  onChange,
  onMove,
  onRemove,
}: {
  rule: PriceWindow;
  index: number;
  count: number;
  symbol: string;
  onChange: (change: Partial<PriceWindow>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const isLast = index === count - 1;

  return (
    <RuleCardFrame
      index={index}
      count={count}
      summary={priceRuleSummary(rule, symbol, isLast)}
      onMove={onMove}
      onRemove={onRemove}
    >
      <PriceRuleFields
        rule={rule}
        label={`Rule ${index + 1}`}
        isLast={isLast}
        symbol={symbol}
        onChange={onChange}
      />
    </RuleCardFrame>
  );
}
