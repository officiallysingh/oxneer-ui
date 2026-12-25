'use client';

import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { priceRuleSummary } from '../../../../_lib/wizard/offer-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { PriceRuleFields } from './PriceRuleFields';

/** A small button that shows an icon only: its name is its tooltip and its label. */
export function RuleIconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tip label={label}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="h-8 w-8 text-muted-foreground"
      >
        {children}
      </Button>
    </Tip>
  );
}

/**
 * One price rule of an open auction in the first save's list: its number and its line, its
 * place among the others, and its fields.
 */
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
  const number = index + 1;
  const label = `Rule ${number}`;
  const isLast = index === count - 1;

  return (
    <div role="group" aria-label={label} className="rounded-md border border-border bg-background">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/60 px-3 py-1.5">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <span className="min-w-0 flex-1 text-[11px] text-muted-foreground">
          {priceRuleSummary(rule, symbol, isLast)}
        </span>
        <div className="flex items-center">
          <RuleIconButton
            label={`Move rule ${number} earlier`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ChevronUp className="h-4 w-4" aria-hidden />
          </RuleIconButton>
          <RuleIconButton
            label={`Move rule ${number} later`}
            disabled={isLast}
            onClick={() => onMove(1)}
          >
            <ChevronDown className="h-4 w-4" aria-hidden />
          </RuleIconButton>
          <RuleIconButton label={`Remove rule ${number}`} disabled={count === 1} onClick={onRemove}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </RuleIconButton>
        </div>
      </div>
      <div className="px-3 py-3">
        <PriceRuleFields
          rule={rule}
          label={label}
          isLast={isLast}
          symbol={symbol}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
