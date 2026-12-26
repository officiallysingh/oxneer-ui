'use client';

import { useId, useState } from 'react';
import { filesOfParticipantStep } from '@oxneer/api';
import { cn, DateTimePicker, Label } from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';
import { deviceTimeZone } from '@/lib/format';

import { dateToZonedInput } from '../../../../../../_lib/wizard/zonedTime';
import {
  paymentEntryOf,
  paymentProblemsOf,
  paymentTypedOf,
  REFERENCE_MAX,
  type PaymentTyped,
} from '../../../../_lib/act-for-participant';
import { refusedOf, type EntryProps } from './entry-props';
import { EntryDialog } from './EntryDialog';
import { ReceiptsField } from './ReceiptsField';

/**
 * A payment the participant made outside the platform, recorded on their step: its reference,
 * when it was made, and the receipts. On a change it opens with the payment as it was reported.
 */
export function PaymentEntry({ auction, asked, words, acting }: EntryProps) {
  const { participant, step } = asked;
  const id = useId();
  const zone = auction.settings.timeZone ?? deviceTimeZone();
  const [typed, setTyped] = useState<PaymentTyped>(() => paymentTypedOf(step, zone));
  /** The receipts the stored report names: the backend keeps their files. */
  const [reportedIds] = useState(() => typed.receiptIds);
  const [wasSent, setWasSent] = useState(false);
  // A payment is never made in the future. The moment the dialog opened is near enough: the save checks.
  const [openedAt] = useState(() => new Date());

  const refused = refusedOf(acting);
  const missing = wasSent ? paymentProblemsOf(typed) : {};
  const problemAt = (field: keyof ReturnType<typeof paymentProblemsOf>) =>
    missing[field] ?? refused.fields[field];
  const whenProblem = problemAt('paidAt');

  const save = () => {
    setWasSent(true);
    if (Object.keys(paymentProblemsOf(typed)).length > 0) return;
    void acting.save(paymentEntryOf(step, typed, zone));
  };

  return (
    <EntryDialog
      words={words}
      said={refused.said}
      isSaving={acting.isSaving}
      canSave
      onClose={acting.close}
      onSave={save}
    >
      <FormField
        id={`${id}-reference`}
        label="Reference"
        value={typed.reference}
        onChange={(reference) => setTyped((before) => ({ ...before, reference }))}
        error={problemAt('reference')}
        placeholder="The cheque, transfer or receipt number"
        maxLength={REFERENCE_MAX}
        disabled={acting.isSaving}
      />

      <div data-slot="paid-at" className="grid gap-1.5">
        <Label htmlFor={`${id}-paid-at`}>Paid on</Label>
        <DateTimePicker
          id={`${id}-paid-at`}
          value={typed.paidAt}
          max={dateToZonedInput(openedAt, zone)}
          onChange={(paidAt) => setTyped((before) => ({ ...before, paidAt }))}
          disabled={acting.isSaving}
          className="max-w-xs"
        />
        <p
          role={whenProblem ? 'alert' : undefined}
          className={cn('text-xs', whenProblem ? 'text-destructive' : 'text-muted-foreground')}
        >
          {whenProblem ?? `On the auction’s clock: ${zone}.`}
        </p>
      </div>

      <ReceiptsField
        place={filesOfParticipantStep(auction.id ?? '', participant.id ?? '', step.stepId)}
        listedAt={{
          auctionId: auction.id ?? '',
          participantId: participant.id ?? '',
          stepId: step.stepId,
        }}
        receiptIds={typed.receiptIds}
        reportedIds={reportedIds}
        problem={problemAt('receiptBlobIds') ?? null}
        disabled={acting.isSaving}
        onAdd={(fileId) =>
          setTyped((before) => ({ ...before, receiptIds: [...before.receiptIds, fileId] }))
        }
        onRemove={(fileId) =>
          setTyped((before) => ({
            ...before,
            receiptIds: before.receiptIds.filter((kept) => kept !== fileId),
          }))
        }
      />
    </EntryDialog>
  );
}
