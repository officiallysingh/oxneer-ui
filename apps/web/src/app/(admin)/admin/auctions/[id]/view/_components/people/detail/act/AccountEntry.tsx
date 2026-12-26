'use client';

import { useId, useState } from 'react';
import type { BankAccount } from '@oxneer/api';
import { Label, RadioGroup, RadioGroupItem, Skeleton } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';
import { maskAccountNo } from '@/components/common/bank/bank-utils';

import { useAccountsOf } from '../../../../_hooks/useViewReads';
import { accountEntryOf, refusalInOneSentence } from '../../../../_lib/act-for-participant';
import { displayNameOf } from '../../../../_lib/people';
import { PartProblemNote } from '../PartProblemNote';
import type { EntryProps } from './entry-props';
import { EntryDialog } from './EntryDialog';

/** The account to start with: the one the step has, else the primary, else the only one. */
function firstChoiceOf(accounts: BankAccount[], givenId: string | null): string | null {
  const given = accounts.find((account) => account.id === givenId);
  const primary = accounts.find((account) => account.primary);
  const only = accounts.length === 1 ? accounts[0] : undefined;
  return (given ?? primary ?? only)?.id ?? null;
}

/**
 * The participant's refund account, chosen in their place among the accounts they saved in
 * their profile. Nobody adds an account for someone else.
 */
export function AccountEntry({ auction, asked, words, acting }: EntryProps) {
  const { participant, step } = asked;
  const who = displayNameOf(participant);
  const accounts = useAccountsOf(auction.id ?? '', participant.username ?? '');
  const givenId = step.evidence?.type === 'BANK_DETAIL_GIVEN' ? step.evidence.bankDetailId : null;
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = picked ?? firstChoiceOf(accounts.data ?? [], givenId ?? null);
  // An account is chosen, not typed: no field of this dialog shows what was refused at one.
  const said = acting.refusal ? refusalInOneSentence(acting.refusal) : null;

  return (
    <EntryDialog
      words={words}
      said={said}
      isSaving={acting.isSaving}
      canSave={chosen !== null}
      onClose={acting.close}
      onSave={() => chosen && void acting.save(accountEntryOf(step, chosen))}
    >
      {accounts.isError && (
        <PartProblemNote
          problem={accounts.error}
          what="accounts"
          onRetry={() => void accounts.refetch()}
        />
      )}
      {accounts.isPending && <Skeleton className="h-24 w-full" />}
      {accounts.data?.length === 0 && (
        <p data-slot="no-accounts" className="text-sm text-muted-foreground">
          {who} has saved no bank account. They add one in their profile; then it can be chosen
          here.
        </p>
      )}
      {accounts.data && accounts.data.length > 0 && (
        <AccountChoice
          accounts={accounts.data}
          chosen={chosen}
          disabled={acting.isSaving}
          onChoose={setPicked}
        />
      )}
    </EntryDialog>
  );
}

interface AccountChoiceProps {
  accounts: BankAccount[];
  chosen: string | null;
  disabled: boolean;
  onChoose: (bankDetailId: string) => void;
}

function AccountChoice({ accounts, chosen, disabled, onChoose }: AccountChoiceProps) {
  const id = useId();

  return (
    <RadioGroup
      aria-label="Refund account"
      value={chosen ?? ''}
      onValueChange={onChoose}
      disabled={disabled}
      className="gap-2"
    >
      {accounts.map((account) => (
        <Label
          key={account.id}
          htmlFor={`${id}-${account.id}`}
          className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 font-normal has-[[data-state=checked]]:border-primary"
        >
          <RadioGroupItem id={`${id}-${account.id}`} value={account.id} className="mt-0.5" />
          <span className="min-w-0 space-y-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
              {account.bank.name}
              {account.primary && <Pill tone="outline">Primary</Pill>}
            </span>
            <span className="block font-mono text-xs text-muted-foreground">
              {maskAccountNo(account.accountNo)} · {account.ifscCode}
            </span>
          </span>
        </Label>
      ))}
    </RadioGroup>
  );
}
