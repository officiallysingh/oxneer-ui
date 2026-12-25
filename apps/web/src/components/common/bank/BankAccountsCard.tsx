'use client';

import type { BankAccount } from '@oxneer/api';
import { Button, cn, Skeleton } from '@oxneer/ui';
import { Info, Landmark, Lock, Plus } from 'lucide-react';
import { useState } from 'react';

import { TextAction } from '@/components/common/admin/TextAction';

import { BankAccountDialog } from './BankAccountDialog';
import { BankAccountMenu } from './BankAccountMenu';
import { BankAccountSummary } from './BankAccountSummary';
import { ChequeDialog } from './ChequeDialog';
import { RemoveBankAccountDialog } from './RemoveBankAccountDialog';
import { useBankAccounts } from './useBankAccounts';

/** `null` = add; an account = edit it. */
type DialogTarget = { account: BankAccount | null } | null;

/** The signed-in user's bank accounts: the list, add and edit, make primary, remove. */
export function BankAccountsCard() {
  const bank = useBankAccounts('me');
  const [dialog, setDialog] = useState<DialogTarget>(null);
  const [removing, setRemoving] = useState<BankAccount | null>(null);
  const [chequeOf, setChequeOf] = useState<BankAccount | null>(null);
  const hasAccounts = bank.accounts.length > 0;

  const openAdd = () => setDialog({ account: null });

  return (
    <section
      data-slot="bank-accounts-card"
      aria-labelledby="bank-accounts-title"
      className="rounded-xl border border-border bg-card"
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
          <Landmark className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-[1_1_200px]">
          <h2 id="bank-accounts-title" className="font-display text-base font-semibold">
            Bank accounts
          </h2>
          <p className="text-xs text-muted-foreground">
            An auction that asks for bank details offers these. Refunds and payouts go to the one
            you give it.
          </p>
        </div>
        {hasAccounts && (
          <Button size="sm" variant="outline" onClick={openAdd}>
            <Plus aria-hidden />
            Add account
          </Button>
        )}
      </header>

      <BankAccountsBody
        bank={bank}
        onAdd={openAdd}
        onEdit={(account) => setDialog({ account })}
        onRemove={setRemoving}
        onSeeCheque={setChequeOf}
      />

      {hasAccounts && (
        <p className="flex items-center gap-2.5 border-t border-border px-5 py-3 text-xs text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          Only the last 4 digits of an account number are shown after saving.
        </p>
      )}

      {dialog && (
        <BankAccountDialog
          account={dialog.account}
          currentPrimary={bank.primary}
          isFirst={!hasAccounts}
          onClose={() => setDialog(null)}
        />
      )}
      {removing && (
        <RemoveBankAccountDialog
          account={removing}
          others={bank.accounts.filter((account) => account.id !== removing.id)}
          onCancel={() => setRemoving(null)}
          onConfirm={(newPrimary) => bank.remove(removing, newPrimary)}
        />
      )}
      {chequeOf && <ChequeDialog account={chequeOf} onClose={() => setChequeOf(null)} />}
    </section>
  );
}

interface BankAccountsBodyProps {
  bank: ReturnType<typeof useBankAccounts>;
  onAdd: () => void;
  onEdit: (account: BankAccount) => void;
  onRemove: (account: BankAccount) => void;
  onSeeCheque: (account: BankAccount) => void;
}

function BankAccountsBody({ bank, onAdd, onEdit, onRemove, onSeeCheque }: BankAccountsBodyProps) {
  if (bank.isLoading) return <BankAccountsSkeleton />;
  if (bank.error) {
    return (
      <p role="alert" className="px-5 py-4 text-sm text-destructive">
        {bank.error} <TextAction onClick={() => void bank.reload()}>Try again</TextAction>
      </p>
    );
  }
  if (bank.accounts.length === 0) return <EmptyBankAccounts onAdd={onAdd} />;

  return (
    <>
      {!bank.primary && (
        <p className="flex items-start gap-2.5 border-b border-border bg-warning/10 px-5 py-3 text-sm text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          None of your accounts is primary. Make one primary from its menu.
        </p>
      )}
      <ul className="divide-y divide-border">
        {bank.accounts.map((account) => (
          <li
            key={account.id}
            className={cn(
              'flex flex-wrap items-center gap-3.5 px-5 py-4',
              account.primary && 'bg-primary/[0.04]',
            )}
          >
            <BankAccountSummary account={account} />
            <BankAccountMenu
              account={account}
              busy={bank.busyId === account.id}
              disabled={bank.busyId !== null}
              onMakePrimary={() => void bank.makePrimary(account)}
              onEdit={() => onEdit(account)}
              onSeeCheque={() => onSeeCheque(account)}
              onRemove={() => onRemove(account)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Two rows in the shape of the list, so the card does not jump when the accounts arrive. */
function BankAccountsSkeleton() {
  return (
    <ul className="divide-y divide-border" aria-busy="true" aria-label="Loading bank accounts">
      {[0, 1].map((row) => (
        <li key={row} className="flex items-center gap-3.5 px-5 py-4">
          <Skeleton className="h-11 w-11 rounded-md" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-9 w-9 rounded-md" />
        </li>
      ))}
    </ul>
  );
}

function EmptyBankAccounts({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-10 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-muted text-muted-foreground">
        <Landmark className="h-6 w-6" aria-hidden />
      </span>
      <h3 className="font-display text-base font-semibold">No bank account yet</h3>
      <p className="max-w-[360px] text-sm text-muted-foreground">
        Add one before you enter an auction that asks for bank details. Keep the IFSC code, the
        account number and a photo of a cancelled cheque at hand.
      </p>
      <Button className="mt-1.5" onClick={onAdd}>
        <Plus aria-hidden />
        Add bank account
      </Button>
    </div>
  );
}
