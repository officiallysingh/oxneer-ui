'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, cn, RadioGroup, RadioGroupItem, Skeleton } from '@oxneer/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import {
  accountLabel,
  BankAccountDialog,
  BankAccountSummary,
  bankQueries,
  useBankAccounts,
  type ListedBankAccount,
} from '@/components/common/bank';

import {
  asShownAccount,
  givenAccountSince,
  pickedAccountId,
  type GivenAccount,
} from '../../_lib/bank-step';
import type { ChecklistStep } from '../../_lib/step-checklist';
import { formIdOf } from './form-id';
import { bringIntoView, StepNote } from './StepNotes';
import { StepSendButton } from './StepSendButton';

interface BankStepProps {
  entry: ChecklistStep;
  /** The account the person gave this auction before, as the auction keeps it. */
  given: GivenAccount | null;
  /** The account the person chose and has not sent yet. */
  chosenId: string | undefined;
  onChoose: (bankDetailId: string) => void;
  /** Sends the step with this account of the person's. */
  onSubmit: (bankDetailId: string) => void;
  isSending: boolean;
}

/**
 * The bank details step: the person gives one of their own bank accounts, or adds one first.
 * Once the step is closed they read the account the auction has; anyone else reads what the
 * step is for.
 */
export function BankStep(props: BankStepProps) {
  const { entry, given } = props;
  const takesPart = entry.state !== null;

  return (
    <div data-slot="bank-step" className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Refunds of what you pay in this auction go to the bank account you give here.
      </p>
      {takesPart && entry.work.how === 'NONE' && <AccountOnRecord given={given} />}
      {takesPart && entry.work.how !== 'NONE' && <AccountToGive {...props} />}
    </div>
  );
}

type SendBankStepProps = Pick<BankStepProps, 'entry' | 'given' | 'chosenId' | 'isSending'>;

/**
 * The button in the dialog's foot that gives the marked account. It is there only once the
 * person has an account to give: until then adding one is the one thing to do. For a step done
 * before it waits until the marked account is another than the one the auction has.
 */
export function SendBankStep({ entry, given, chosenId, isSending }: SendBankStepProps) {
  const accounts = useQuery(bankQueries.own());
  // No accounts, or accounts that could not be read again: the step shows no form to send then.
  if (accounts.isError || !accounts.data || accounts.data.length === 0) return null;

  const pickedId = pickedAccountId({ accounts: accounts.data, given, chosenId });
  const isTheOneGiven = given !== null && pickedId === given.id;
  return (
    <StepSendButton
      entry={entry}
      isSending={isSending}
      hasNothingToSave={entry.work.how === 'CHANGE' && isTheOneGiven}
    />
  );
}

/** The account the auction has, to read. */
function AccountOnRecord({ given }: { given: GivenAccount | null }) {
  if (!given) {
    return (
      <StepNote slot="bank-none-given" tone="muted">
        You gave no bank account.
      </StepNote>
    );
  }
  return (
    <div data-slot="bank-given" className="space-y-2">
      <p className="text-sm font-medium text-foreground">The account this auction has from you</p>
      <div className="rounded-lg border border-border px-4 py-3">
        <BankAccountSummary account={asShownAccount(given)} />
      </div>
    </div>
  );
}

function AccountToGive({ entry, given, chosenId, onChoose, onSubmit, isSending }: BankStepProps) {
  const bank = useBankAccounts('me');
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [isUnpicked, setIsUnpicked] = useState(false);
  // The accounts there were when "Add" was pressed: the one that is new afterwards is chosen.
  const knownBeforeAdding = useRef<ReadonlySet<string>>(new Set());

  if (bank.isLoading) return <AccountsSkeleton />;
  if (bank.error !== null) return <AccountsNotRead message={bank.error} onRetry={bank.reload} />;

  const { accounts } = bank;
  const pickedId = pickedAccountId({ accounts, given, chosenId });

  function choose(bankDetailId: string) {
    setIsUnpicked(false);
    onChoose(bankDetailId);
  }

  function startAdding() {
    knownBeforeAdding.current = new Set(accounts.map((account) => account.id));
    setIsAdding(true);
  }

  function chooseTheAddedAccount() {
    const now = queryClient.getQueryData(bankQueries.own().queryKey) ?? [];
    const added = now.find((account) => !knownBeforeAdding.current.has(account.id));
    if (added) choose(added.id);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    setIsUnpicked(pickedId === null);
    if (pickedId !== null) onSubmit(pickedId);
  }

  return (
    <>
      <form
        id={formIdOf(entry.step.id ?? '')}
        data-slot="bank-step-form"
        onSubmit={send}
        className="space-y-4"
      >
        {given && entry.work.how === 'CHANGE' && (
          <GivenBefore
            given={given}
            accounts={accounts}
            onUseAsItIsNow={() => onSubmit(given.id)}
            isSending={isSending}
          />
        )}
        {isUnpicked && (
          // The button that sends is in the dialog's foot, the reason it did not up here.
          <div ref={bringIntoView} data-slot="bank-unpicked" role="alert">
            <ErrorAlert message="Choose the account refunds go to." />
          </div>
        )}
        {accounts.length === 0 ? (
          <p data-slot="bank-no-accounts" className="text-sm text-foreground">
            You have no bank account yet. Add one to do this step.
          </p>
        ) : (
          <AccountChoice
            accounts={accounts}
            pickedId={pickedId}
            onChoose={choose}
            disabled={isSending}
          />
        )}
        <Button
          type="button"
          // Without an account adding one is all the step asks, and nothing can be sent yet.
          variant={accounts.length === 0 ? 'default' : 'outline'}
          onClick={startAdding}
          disabled={isSending}
        >
          <Plus aria-hidden />
          {accounts.length === 0 ? 'Add a bank account' : 'Add another account'}
        </Button>
      </form>

      {/* Beside the form, not in it: React passes a dialog's events on to what rendered it, and
          saving an account inside the step's form would send the step as well. */}
      {isAdding && (
        <BankAccountDialog
          account={null}
          currentPrimary={bank.primary}
          isFirst={accounts.length === 0}
          onClose={() => setIsAdding(false)}
          onSaved={chooseTheAddedAccount}
        />
      )}
    </>
  );
}

interface AccountChoiceProps {
  accounts: ListedBankAccount[];
  pickedId: string | null;
  onChoose: (bankDetailId: string) => void;
  disabled: boolean;
}

function AccountChoice({ accounts, pickedId, onChoose, disabled }: AccountChoiceProps) {
  return (
    <RadioGroup
      aria-label="The account refunds go to"
      // Radix reads "no value" as "not controlled": an empty one keeps the choice with the page.
      value={pickedId ?? ''}
      onValueChange={onChoose}
      disabled={disabled}
      className="gap-2"
    >
      {accounts.map((account) => (
        <label
          key={account.id}
          data-slot="bank-account-choice"
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted/40',
            account.id === pickedId && 'border-primary bg-primary/5',
          )}
        >
          <RadioGroupItem value={account.id} aria-label={accountLabel(account)} />
          <BankAccountSummary account={account} />
        </label>
      ))}
    </RadioGroup>
  );
}

interface GivenBeforeProps {
  given: GivenAccount;
  accounts: ListedBankAccount[];
  onUseAsItIsNow: () => void;
  isSending: boolean;
}

/**
 * The account the auction has, and what became of it in the profile since. The auction keeps a
 * copy: an edit in the profile reaches it only when the step is saved again.
 */
function GivenBefore({ given, accounts, onUseAsItIsNow, isSending }: GivenBeforeProps) {
  const since = givenAccountSince(given, accounts);

  return (
    <div data-slot="bank-given" data-since={since} className="space-y-2">
      <p className="text-sm text-foreground">
        This auction has <span className="font-medium">{accountLabel(asShownAccount(given))}</span>{' '}
        from you.
      </p>
      {since === 'CHANGED' && (
        <div className="space-y-2">
          <StepNote slot="bank-given-changed" tone="info">
            You changed this account in your profile since. The auction keeps the earlier details
            until you save the account here again.
          </StepNote>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onUseAsItIsNow}
            disabled={isSending}
          >
            Use the details as they are now
          </Button>
        </div>
      )}
      {since === 'REMOVED' && (
        <StepNote slot="bank-given-removed" tone="info">
          You removed this account from your profile since. The auction keeps its details until you
          give it another account.
        </StepNote>
      )}
    </div>
  );
}

function AccountsSkeleton() {
  return (
    <div data-slot="bank-accounts-skeleton" className="space-y-2" aria-hidden>
      <Skeleton className="h-[68px] w-full rounded-lg" />
      <Skeleton className="h-[68px] w-full rounded-lg" />
      <Skeleton className="h-9 w-44 rounded-md" />
    </div>
  );
}

function AccountsNotRead({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div data-slot="bank-accounts-problem" className="space-y-3">
      <ErrorAlert message={message} />
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </div>
  );
}
