'use client';

import type { BankAccount } from '@oxneer/api';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  cn,
  Label,
  RadioGroup,
  RadioGroupItem,
} from '@oxneer/ui';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

import { accountLabel } from './bank-utils';

interface RemoveBankAccountDialogProps {
  account: BankAccount;
  /** The user's other accounts: one of them becomes primary when the primary one is removed. */
  others: BankAccount[];
  onCancel: () => void;
  /** Resolves true when removed. */
  onConfirm: (newPrimary?: BankAccount) => Promise<boolean>;
}

function consequenceOf(account: BankAccount, needsNewPrimary: boolean): string {
  if (needsNewPrimary) return 'This is your primary account. Choose the one that takes its place.';
  if (account.primary) return 'This is your only account.';
  return 'You can add it again later.';
}

/** Confirms the removal; for the primary account it asks which account takes its place. */
export function RemoveBankAccountDialog({
  account,
  others,
  onCancel,
  onConfirm,
}: RemoveBankAccountDialogProps) {
  const needsNewPrimary = account.primary && others.length > 0;
  const [newPrimaryId, setNewPrimaryId] = useState(others[0]?.id ?? '');
  const [isRemoving, setIsRemoving] = useState(false);

  async function confirm() {
    setIsRemoving(true);
    const newPrimary = needsNewPrimary
      ? others.find((other) => other.id === newPrimaryId)
      : undefined;
    const removed = await onConfirm(newPrimary);
    setIsRemoving(false);
    if (removed) onCancel();
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isRemoving && onCancel()}>
      <AlertDialogContent className="max-w-[440px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-lg">
            Remove {accountLabel(account)}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {consequenceOf(account, needsNewPrimary)} An auction you have entered keeps the account
            as you gave it there.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {needsNewPrimary && (
          <RadioGroup
            value={newPrimaryId}
            onValueChange={setNewPrimaryId}
            aria-label="New primary account"
            className="gap-2"
          >
            {others.map((other) => {
              const inputId = `new-primary-${other.id}`;
              const isChosen = other.id === newPrimaryId;
              return (
                <Label
                  key={other.id}
                  htmlFor={inputId}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-md border p-3 font-normal leading-normal',
                    isChosen ? 'border-primary bg-primary/[0.06]' : 'border-border',
                  )}
                >
                  <RadioGroupItem id={inputId} value={other.id} />
                  <span className="flex-1">
                    <span className="block font-semibold">{accountLabel(other)}</span>
                    {isChosen && (
                      <span className="block text-[12.5px] text-muted-foreground">
                        Becomes primary
                      </span>
                    )}
                  </span>
                </Label>
              );
            })}
          </RadioGroup>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={() => void confirm()} disabled={isRemoving}>
            {isRemoving && <Loader2 className="animate-spin" aria-hidden />}
            Remove account
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
