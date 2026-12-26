import type { OnlinePayment, Participant } from '@oxneer/api';

import { DateTime } from '@/components/common/DateTime';
import { Money } from '@/components/common/Money';

import type { StepDetail } from '../../../_lib/participant-detail';
import { EvidenceFacts, Fact } from './EvidenceFacts';
import { RefundAccount } from './RefundAccount';
import { StepFormAnswers } from './StepFormAnswers';

interface StepEvidenceProps {
  auctionId: string;
  /** The auction's currency: one currency per auction. */
  currency: string;
  participant: Participant;
  step: StepDetail;
}

/** What the participant, or the auctioneer for them, gave on the step, by its kind. */
export function StepEvidence({ auctionId, currency, participant, step }: StepEvidenceProps) {
  const evidence = step.evidence;
  if (!evidence) return null;

  switch (evidence.type) {
    case 'TERMS_ACCEPTED':
      return <p className="text-sm text-foreground">Accepted the terms and conditions.</p>;
    case 'FORM_ANSWERS':
      return (
        <StepFormAnswers auctionId={auctionId} participantId={participant.id ?? ''} step={step} />
      );
    case 'BANK_DETAIL_GIVEN':
      return (
        <RefundAccount
          auctionId={auctionId}
          participant={participant}
          bankDetailId={evidence.bankDetailId}
        />
      );
    case 'OFFLINE_PAYMENT':
      return (
        <EvidenceFacts>
          <Fact label="Paid">Outside the platform</Fact>
          <Fact label="Reference">{evidence.reference}</Fact>
          <Fact label="Paid at">
            <DateTime value={evidence.paidAt} />
          </Fact>
        </EvidenceFacts>
      );
    case 'ONLINE_PAYMENT':
      return (
        <EvidenceFacts>
          <Fact label="Paid">Online</Fact>
          <Fact label="Amount">
            <Money amount={evidence.amount} currency={currency} />
          </Fact>
          <Fact label="Paid at">
            <DateTime value={evidence.paidAt} />
          </Fact>
        </EvidenceFacts>
      );
    case 'PRICE_CREDITED':
      return (
        <p className="text-sm text-foreground">
          Paid in full by the deposits credited at the award:{' '}
          <Money amount={evidence.amount} currency={currency} />.
        </p>
      );
    default:
      return null;
  }
}

interface MoneyNotTakenProps {
  currency: string;
  step: StepDetail;
}

/**
 * Online money the step keeps without being completed by it: paid after the deadline, or for a
 * step already paid or reported paid. Declined, it goes back to the payer.
 */
export function MoneyNotTaken({ currency, step }: MoneyNotTakenProps) {
  if (!step.latePayment && !step.duplicatePayment) return null;

  return (
    <div
      data-slot="money-not-taken"
      className="space-y-1 rounded-md border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-foreground"
    >
      {step.latePayment && (
        <p>
          <PaymentInWords payment={step.latePayment} currency={currency} />, after the deadline. It
          did not complete the step.
        </p>
      )}
      {step.duplicatePayment && (
        <p>
          <PaymentInWords payment={step.duplicatePayment} currency={currency} />, for a step that
          was already paid or reported paid.
        </p>
      )}
      {step.latePaymentDeclinedAt && (
        <p>
          Declined on <DateTime value={step.latePaymentDeclinedAt} />, to be refunded.
        </p>
      )}
    </div>
  );
}

function PaymentInWords({ payment, currency }: { payment: OnlinePayment; currency: string }) {
  return (
    <>
      <Money amount={payment.amount} currency={currency} className="font-medium" /> was paid online
      on <DateTime value={payment.paidAt} />
    </>
  );
}
