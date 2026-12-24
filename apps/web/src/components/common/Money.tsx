import { cn } from '@oxneer/ui';

import { formatMoney } from '@/lib/format';

interface MoneyProps {
  /** Nothing to show renders a dash: the backend leaves out a price the viewer may not read. */
  amount: number | null | undefined;
  /** The auction's currency (`settings.currency`): one currency per auction. */
  currency: string;
  className?: string;
}

/** An amount with its symbol and digit grouping, at the currency's decimals: "₹10,300.00". */
export function Money({ amount, currency, className }: MoneyProps) {
  if (amount === null || amount === undefined) {
    return <span className={cn('text-muted-foreground', className)}>—</span>;
  }
  return (
    <span data-slot="money" className={cn('whitespace-nowrap tabular-nums', className)}>
      {formatMoney(amount, currency)}
    </span>
  );
}
