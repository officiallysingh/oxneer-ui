'use client';

import type { Bank } from '@oxneer/api';

import { DeleteRowButton, EditRowButton } from '../../_components/RowParts';
import type { BankActionStates } from '../_hooks/useBankActionStates';
import { isOffered } from '../_lib/bank-actions';

interface BankLineProps {
  bank: Bank;
  /** What the signed-in user may do; a reader gets the line with no button. */
  actions: BankActionStates;
  onEdit: () => void;
  onDelete: () => void;
}

/** A bank: its name, its IFSC prefix, and what may be done to it. */
export function BankLine({ bank, actions, onEdit, onDelete }: BankLineProps) {
  return (
    <li className="flex min-h-12 items-center gap-1 py-0.5 pl-4 pr-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2">
        <span className="min-w-0 break-words text-sm font-medium text-foreground">{bank.name}</span>
        <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted-foreground">
          <span className="sr-only">IFSC prefix </span>
          {bank.ifscPrefix}
        </span>
      </div>
      {isOffered(actions.ofBank, 'edit') && (
        <EditRowButton tip="Edit bank" label={`Edit ${bank.name}`} onClick={onEdit} />
      )}
      {isOffered(actions.ofBank, 'delete') && (
        <DeleteRowButton tip="Delete bank" label={`Delete ${bank.name}`} onClick={onDelete} />
      )}
    </li>
  );
}
