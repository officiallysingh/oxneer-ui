'use client';

import type { Bank } from '@oxneer/api';
import {
  cn,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@oxneer/ui';

import { TextAction } from '@/components/common/admin/TextAction';

interface BankPickerProps {
  id: string;
  banks: Bank[];
  /** The id of the chosen bank; empty while none is chosen. */
  value: string;
  onChange: (bankId: string) => void;
  error?: string;
  disabled?: boolean;
  /** The platform's list did not load: there is nothing to pick from until it does. */
  banksFailed: boolean;
  onReadBanksAgain: () => void;
}

/** The bank of an account, picked from the platform's list when the IFSC code does not name it. */
export function BankPicker({
  id,
  banks,
  value,
  onChange,
  error,
  disabled,
  banksFailed,
  onReadBanksAgain,
}: BankPickerProps) {
  const errorId = `${id}-error`;

  if (banksFailed) {
    return (
      <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
        The list of banks could not be loaded.{' '}
        <TextAction onClick={onReadBanksAgain}>Try again</TextAction>
      </p>
    );
  }

  return (
    <div data-slot="bank-picker" className="space-y-1.5">
      <Label htmlFor={id} className={cn(error && 'text-destructive')}>
        Bank
        <span className="ml-0.5 text-destructive" aria-hidden>
          *
        </span>
      </Label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn('w-full', error && 'border-destructive')}
        >
          <SelectValue placeholder="Select a bank…" />
        </SelectTrigger>
        <SelectContent>
          {banks.map((bank) => (
            <SelectItem key={bank.id} value={bank.id}>
              {bank.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
