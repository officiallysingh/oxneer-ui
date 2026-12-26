'use client';

import { RefreshCw } from 'lucide-react';
import { nameOf, type Auction, type Step } from '@oxneer/api';
import { Button, Skeleton } from '@oxneer/ui';

import { DateTime } from '@/components/common/DateTime';

import { usePaymentDue } from '../../_hooks/usePaymentDue';
import {
  paymentMadeOf,
  sumInWords,
  type HeadToRead,
  type PaymentMade,
  type PaymentToRead,
} from '../../_lib/payment-due';
import type { ChecklistStep } from '../../_lib/step-checklist';
import { StepNote } from './StepNotes';

interface PaymentStepProps {
  auction: Auction;
  entry: ChecklistStep;
}

/**
 * A payment step, to read: what it is made of, head by head with what happens to the money at
 * each outcome, how it is paid, and for someone the step is open for the sum to pay now. Paying
 * itself is not here yet (`PaymentNotHere`).
 */
export function PaymentStep({ auction, entry }: PaymentStepProps) {
  const due = usePaymentDue(auction, entry);

  if (due.kind === 'LOADING') return <PaymentSkeleton />;
  if (due.kind === 'PROBLEM') return <PaymentNotRead onRetry={due.readAgain} />;
  if (due.kind === 'DEFINED') {
    return (
      <div data-slot="payment-step" className="space-y-4">
        <PaymentHeads heads={due.heads} />
        <HowItIsPaid isOffline={isPaidOffline(entry.step)} isAboveTheOnlineLimit={false} />
      </div>
    );
  }

  const { payment } = due;
  const made = paymentMadeOf(entry.progress, auction.settings.currency);
  return (
    <div data-slot="payment-step" className="space-y-4">
      <PaymentHeads heads={payment.heads} />
      <PaymentSum payment={payment} label={sumInWords(entry.state)} />
      {made ? (
        <HowItWasPaid made={made} zone={auction.settings.timeZone} />
      ) : (
        <HowItIsPaid
          isOffline={payment.payOffline}
          isAboveTheOnlineLimit={payment.payOffline && !isPaidOffline(entry.step)}
        />
      )}
      {payment.payableLate && (
        <StepNote slot="payment-late" tone="info">
          The time for this payment is over. It can still be made while the auctioneer decides what
          happens to the award.
        </StepNote>
      )}
      {entry.work.how === 'COMPLETE' && <PaymentNotHere isOffline={payment.payOffline} />}
      {entry.work.how === 'CHANGE' && <CorrectionNotHere />}
    </div>
  );
}

function isPaidOffline(step: Step): boolean {
  return 'mode' in step && nameOf(step.mode) === 'OFFLINE';
}

function PaymentHeads({ heads }: { heads: HeadToRead[] }) {
  if (heads.length === 0) return null;

  return (
    <ul
      data-slot="payment-heads"
      aria-label="What this payment is made of"
      className="divide-y divide-border rounded-lg border border-border"
    >
      {heads.map((head) => (
        <li key={head.name} data-slot="payment-head" className="space-y-1 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <p className="min-w-0 text-sm font-medium text-foreground">
              <span data-slot="payment-head-name">{head.name}</span>{' '}
              <span className="ml-1 text-xs font-normal text-muted-foreground">{head.kind}</span>
            </p>
            <p
              data-slot="payment-head-amount"
              className="text-sm font-medium text-foreground tabular-nums"
            >
              {head.amount}
            </p>
          </div>
          {head.description && <p className="text-sm text-muted-foreground">{head.description}</p>}
          {head.terms && (
            <p data-slot="payment-head-terms" className="text-xs text-muted-foreground">
              {head.terms}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The sum, called by what it is to the person, and what the deposits counted towards the price took off it. */
function PaymentSum({ payment, label }: { payment: PaymentToRead; label: string }) {
  return (
    <dl data-slot="payment-sum" className="space-y-1 rounded-lg bg-muted/40 px-4 py-3">
      {payment.credited !== null && (
        <div
          data-slot="payment-credited"
          className="flex items-baseline justify-between gap-4 text-sm text-muted-foreground"
        >
          <dt className="min-w-0">Your deposits counted towards the price</dt>
          <dd className="shrink-0 tabular-nums">−{payment.credited}</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-4">
        <dt className="min-w-0 text-sm font-medium text-foreground">{label}</dt>
        <dd
          data-slot="payment-total"
          className="shrink-0 font-display text-lg font-semibold text-foreground tabular-nums"
        >
          {payment.total}
        </dd>
      </div>
    </dl>
  );
}

interface HowItIsPaidProps {
  isOffline: boolean;
  /** An online step whose amount is more than can be paid online. */
  isAboveTheOnlineLimit: boolean;
}

function HowItIsPaid({ isOffline, isAboveTheOnlineLimit }: HowItIsPaidProps) {
  return (
    <p data-slot="payment-mode" className="text-sm text-muted-foreground">
      {isAboveTheOnlineLimit && 'This amount is more than can be paid online. '}
      {isOffline
        ? 'It is paid outside the platform (cash, cheque or bank transfer) and reported to the auctioneer, who confirms it.'
        : 'It is paid online, on this platform.'}
    </p>
  );
}

/** How the payment was made, from the person's record: what an entry by the auctioneer is checked against. */
function HowItWasPaid({ made, zone }: { made: PaymentMade; zone: string }) {
  return (
    <p data-slot="payment-made" className="text-sm text-muted-foreground">
      {made.how === 'OUTSIDE' && (
        <>
          Paid outside the platform on <DateTime value={made.paidAt} auctionZone={zone} />.
          Reference: <span className="text-foreground">{made.reference}</span>
        </>
      )}
      {made.how === 'ONLINE' && (
        <>
          {made.amount} paid online on <DateTime value={made.paidAt} auctionZone={zone} />.
        </>
      )}
      {made.how === 'CREDITED' &&
        `Your deposits counted towards the price paid this: ${made.amount}.`}
    </p>
  );
}

/**
 * Where paying comes: the online checkout and the report of a payment made outside the platform
 * (entry M of the plan, track 60). Until then the page says what the person can do.
 */
function PaymentNotHere({ isOffline }: { isOffline: boolean }) {
  return (
    <p data-slot="payment-not-here" className="text-sm text-foreground">
      {isOffline
        ? 'Reporting a payment on this page is not available yet. Pay the auctioneer as they tell you: they can record your payment, which completes this step.'
        : 'Paying on this page is not available yet. Ask the auctioneer how to pay meanwhile: they can record a payment made outside the platform, which completes this step.'}
    </p>
  );
}

/**
 * A payment outside the platform can be corrected once it is reported or entered (the checklist
 * offers "Change"). That comes with the report itself (track 60); until then the page says so.
 */
function CorrectionNotHere() {
  return (
    <p data-slot="payment-change-not-here" className="text-sm text-foreground">
      Correcting a payment on this page is not available yet. Contact the auctioneer if something is
      wrong with it.
    </p>
  );
}

function PaymentSkeleton() {
  return (
    <div data-slot="payment-skeleton" className="space-y-3" aria-hidden>
      <Skeleton className="h-[76px] w-full rounded-lg" />
      <Skeleton className="h-[76px] w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-lg" />
    </div>
  );
}

function PaymentNotRead({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      data-slot="payment-problem"
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3"
    >
      <p className="text-sm text-muted-foreground">What is due could not be read.</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </div>
  );
}
