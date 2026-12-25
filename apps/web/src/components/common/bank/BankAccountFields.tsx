'use client';

import type { Bank, BankAccount } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { Check, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useController } from 'react-hook-form';

import { ControlledToggleField } from '@/components/common/admin/ControlledToggleField';
import { FormField } from '@/components/common/admin/FormField';
import { TextAction } from '@/components/common/admin/TextAction';
import { IFSC_TIP } from '@/lib/validation';

import { BankPicker } from './BankPicker';
import { ChequeField } from './ChequeField';
import {
  accountLabel,
  asIfscCode,
  bankShortName,
  findBankByIfsc,
  IFSC_LENGTH,
  isValidIfsc,
  maskAccountNo,
} from './bank-utils';
import type { useBankAccountForm } from './useBankAccountForm';

interface BankAccountFieldsProps {
  accountForm: ReturnType<typeof useBankAccountForm>;
  account: BankAccount | null;
  banks: Bank[];
  banksFailed: boolean;
  onReadBanksAgain: () => void;
  isFirst: boolean;
  currentPrimary?: BankAccount;
}

export const IFSC_FIELD_ID = 'bank-ifsc';

const digitsOnly = (typed: string) => typed.replace(/\D/g, '');

/** The fields of a bank account, in the order a cheque is read: code and bank, number, image. */
export function BankAccountFields({
  accountForm,
  account,
  banks,
  banksFailed,
  onReadBanksAgain,
  isFirst,
  currentPrimary,
}: BankAccountFieldsProps) {
  const { form, typed, isSaving, changingAccountNo } = accountForm;
  const { control } = form;
  const ifsc = useController({ control, name: 'ifscCode' });
  const bank = useController({ control, name: 'bank' });
  const accountNo = useController({ control, name: 'accountNo' });
  const confirmAccountNo = useController({ control, name: 'confirmAccountNo' });
  const cheque = useController({ control, name: 'cancelCheck' });
  const [picksBank, setPicksBank] = useState(false);
  const [showsAccountNo, setShowsAccountNo] = useState(false);

  const isIfscValid = isValidIfsc(typed.ifscCode);
  const chosenBank =
    banks.find((one) => one.id === typed.bank) ??
    (account?.bank.id === typed.bank ? account.bank : undefined);
  const numbersMatch =
    isValidAccountNoPair(typed.accountNo, typed.confirmAccountNo) &&
    !confirmAccountNo.fieldState.error;

  function typeIfsc(raw: string) {
    const code = asIfscCode(raw);
    ifsc.field.onChange(code);
    if (picksBank) return;

    // The code names its bank. A code of no listed bank leaves the choice to the person, and
    // what they chose stays while only the branch's part of the code is typed.
    const bankOfCode = findBankByIfsc(banks, code);
    const isAnotherBank = code.slice(0, 4) !== typed.ifscCode.slice(0, 4);
    if (!bankOfCode && !isAnotherBank) return;
    form.setValue('bank', bankOfCode?.id ?? '', { shouldDirty: true });
    form.clearErrors('bank');
  }

  return (
    <>
      <FormField
        id={IFSC_FIELD_ID}
        label="IFSC code"
        required
        value={ifsc.field.value}
        onChange={typeIfsc}
        onBlur={ifsc.field.onBlur}
        inputRef={ifsc.field.ref}
        error={ifsc.fieldState.error?.message}
        disabled={isSaving}
        tip={IFSC_TIP}
        placeholder="ICIC0000733"
        maxLength={IFSC_LENGTH}
        inputClassName="font-mono uppercase tracking-wider"
        suffix={
          isIfscValid ? (
            <Check className="h-4 w-4 text-success" role="img" aria-label="Valid IFSC code" />
          ) : null
        }
      >
        {isIfscValid && chosenBank && !picksBank && (
          <div className="flex items-center gap-2.5 rounded-md bg-muted/60 px-3 py-2.5">
            <span
              className="grid h-8 w-10 shrink-0 place-items-center rounded-md bg-background text-[11px] font-semibold"
              aria-hidden
            >
              {bankShortName(chosenBank)}
            </span>
            <span className="min-w-0 flex-1 text-sm font-semibold">{chosenBank.name}</span>
            <TextAction onClick={() => setPicksBank(true)} disabled={isSaving}>
              Not right?
            </TextAction>
          </div>
        )}
      </FormField>

      {isIfscValid && (picksBank || !chosenBank) && (
        <BankPicker
          id="bank-select"
          banks={banks}
          value={bank.field.value}
          onChange={bank.field.onChange}
          error={bank.fieldState.error?.message}
          disabled={isSaving}
          banksFailed={banksFailed}
          onReadBanksAgain={onReadBanksAgain}
        />
      )}

      {changingAccountNo ? (
        <>
          <FormField
            id="bank-account-no"
            label="Account number"
            required
            type={showsAccountNo ? 'text' : 'password'}
            value={accountNo.field.value}
            onChange={(value) => accountNo.field.onChange(digitsOnly(value))}
            onBlur={accountNo.field.onBlur}
            inputRef={accountNo.field.ref}
            error={accountNo.fieldState.error?.message}
            disabled={isSaving}
            inputMode="numeric"
            maxLength={18}
            hint="9–18 digits, numbers only."
            inputClassName="tracking-widest"
            suffix={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                onClick={() => setShowsAccountNo((shown) => !shown)}
                aria-label={showsAccountNo ? 'Hide account number' : 'Show account number'}
              >
                {showsAccountNo ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </Button>
            }
          />
          <FormField
            id="bank-account-no-confirm"
            label="Re-enter account number"
            required
            value={confirmAccountNo.field.value}
            onChange={(value) => confirmAccountNo.field.onChange(digitsOnly(value))}
            onBlur={confirmAccountNo.field.onBlur}
            inputRef={confirmAccountNo.field.ref}
            error={confirmAccountNo.fieldState.error?.message}
            disabled={isSaving}
            inputMode="numeric"
            maxLength={18}
            inputClassName="font-mono tracking-wider"
          >
            {numbersMatch && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-success">
                <Check className="h-3.5 w-3.5" aria-hidden />
                Account numbers match
              </p>
            )}
          </FormField>
        </>
      ) : (
        account && (
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Account number</span>
            <div className="flex h-10 items-center gap-2.5 rounded-md border border-input bg-muted/60 px-3">
              <span className="flex-1 font-mono tracking-wider text-muted-foreground tabular-nums">
                {maskAccountNo(account.accountNo)}
              </span>
              <TextAction onClick={accountForm.replaceAccountNo} disabled={isSaving}>
                Change
              </TextAction>
            </div>
            <p className="text-xs text-muted-foreground">
              Changing the number asks you to enter it twice.
            </p>
          </div>
        )
      )}

      <ChequeField
        id="bank-cheque"
        buttonRef={cheque.field.ref}
        value={cheque.field.value}
        savedAddress={account?.cancelCheckUrl}
        onChange={(dataUrl) => {
          cheque.field.onChange(dataUrl);
          form.clearErrors('cancelCheck');
        }}
        error={cheque.fieldState.error?.message}
        disabled={isSaving}
      />

      <div className="rounded-md border border-border px-3.5 py-3">
        <ControlledToggleField
          control={control}
          name="primary"
          marksChange={false}
          label="Set as primary account"
          description={primaryHelpOf(account, isFirst, currentPrimary)}
          disabled={isSaving || isFirst || !!account?.primary}
        />
      </div>
    </>
  );
}

function isValidAccountNoPair(accountNo: string, typedAgain: string): boolean {
  return accountNo !== '' && accountNo === typedAgain;
}

function primaryHelpOf(
  account: BankAccount | null,
  isFirst: boolean,
  currentPrimary?: BankAccount,
) {
  if (isFirst) return 'Your first account is your primary one.';
  if (account?.primary) {
    return 'This is your primary account. Make another account primary to change it.';
  }
  if (currentPrimary) {
    return `Refunds and payouts go to the primary account. ${accountLabel(currentPrimary)} stops being it.`;
  }
  return 'Refunds and payouts go to your primary account.';
}
