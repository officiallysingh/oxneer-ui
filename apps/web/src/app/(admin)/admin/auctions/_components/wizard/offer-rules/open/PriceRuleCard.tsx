'use client';

import type { Evaluation } from '@oxneer/api';

import type { PriceWindow } from '../../../../_lib/wizard/types';
import { RuleDescription } from '../../ui/LiveDescription';
import { RuleCardFrame } from '../RuleCardFrame';
import { PriceRuleFields } from './PriceRuleFields';

/** One price rule of an open auction in the first save's list. */
export function PriceRuleCard({
  rule,
  index,
  count,
  symbol,
  evaluation,
  onChange,
  onMove,
  onRemove,
}: {
  rule: PriceWindow;
  index: number;
  count: number;
  symbol: string;
  /** How the platform describes the rule among the others, or null while it says nothing. */
  evaluation: Evaluation | null;
  onChange: (change: Partial<PriceWindow>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const isLast = index === count - 1;

  return (
    <RuleCardFrame index={index} count={count} onMove={onMove} onRemove={onRemove}>
      <div className="space-y-3">
        <PriceRuleFields
          rule={rule}
          label={`Rule ${index + 1}`}
          isLast={isLast}
          symbol={symbol}
          onChange={onChange}
        />
        <RuleDescription evaluation={evaluation} />
      </div>
    </RuleCardFrame>
  );
}
