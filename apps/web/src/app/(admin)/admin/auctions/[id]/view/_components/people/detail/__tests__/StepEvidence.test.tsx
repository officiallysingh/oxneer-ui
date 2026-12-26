import type { Participant } from '@oxneer/api';
import { render, screen } from '@testing-library/react';

import type { StepDetail } from '../../../../_lib/participant-detail';
import { MoneyNotTaken, StepEvidence } from '../StepEvidence';

jest.mock('@/lib/api', () => ({ api: {}, API_URL: '' }));

const PARTICIPANT = { id: 'p1', username: 'asha' } as Participant;

/** A payment step with nothing given: each test adds what it is about. */
function stepWith(more: Partial<StepDetail>): StepDetail {
  return {
    stepId: 's1',
    awardId: null,
    name: 'Winning amount',
    type: 'POST_AUCTION_PAYMENT_STEP',
    phase: 'POST_AUCTION',
    mandatory: true,
    participantOnly: false,
    state: 'COMPLETED',
    due: null,
    missed: false,
    doneForThemAt: null,
    rejectionReason: null,
    evidence: null,
    latePayment: null,
    duplicatePayment: null,
    latePaymentDeclinedAt: null,
    hasForm: false,
    takesFiles: true,
    reportedReceiptIds: [],
    updatedAt: null,
    history: [],
    ...more,
  };
}

function showEvidence(step: StepDetail) {
  return render(
    <StepEvidence auctionId="a1" currency="INR" participant={PARTICIPANT} step={step} />,
  );
}

describe('StepEvidence', () => {
  it('shows nothing for a step nothing was given on', () => {
    const { container } = showEvidence(stepWith({}));

    expect(container).toBeEmptyDOMElement();
  });

  it('says of an online payment the amount in the auction’s currency and when it was paid', () => {
    showEvidence(
      stepWith({
        evidence: {
          type: 'ONLINE_PAYMENT',
          amount: 10300,
          paidAt: '2026-12-01T10:00:00+05:30',
          paymentId: 'pay_1',
        },
      }),
    );

    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('₹10,300.00')).toBeInTheDocument();
    expect(screen.getByText(/1 Dec 2026/)).toBeInTheDocument();
  });

  it('says of an instalment the deposits paid in full what was credited', () => {
    showEvidence(stepWith({ evidence: { type: 'PRICE_CREDITED', amount: 5000 } }));

    expect(
      screen.getByText(/Paid in full by the deposits credited at the award/),
    ).toBeInTheDocument();
    expect(screen.getByText('₹5,000.00')).toBeInTheDocument();
  });

  it('says of a payment made outside the platform its reference and when it was paid', () => {
    showEvidence(
      stepWith({
        evidence: {
          type: 'OFFLINE_PAYMENT',
          reference: 'UTR 4029',
          paidAt: '2026-12-01T10:00:00+05:30',
          receipts: [],
        },
      }),
    );

    expect(screen.getByText('Outside the platform')).toBeInTheDocument();
    expect(screen.getByText('UTR 4029')).toBeInTheDocument();
  });
});

describe('MoneyNotTaken', () => {
  const payment = {
    type: 'ONLINE_PAYMENT' as const,
    paymentId: 'pay_2',
    amount: 2500,
    paidAt: '2026-12-03T09:00:00+05:30',
  };

  it('shows nothing while the step keeps no money beside what completed it', () => {
    const { container } = render(<MoneyNotTaken currency="INR" step={stepWith({})} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('says that money paid after the deadline did not complete the step', () => {
    render(<MoneyNotTaken currency="INR" step={stepWith({ latePayment: payment })} />);

    const note = screen.getByText(/after the deadline/);
    expect(note).toHaveTextContent('₹2,500.00 was paid online on 3 Dec 2026');
    expect(note).toHaveTextContent('It did not complete the step.');
    expect(screen.queryByText(/Declined/)).not.toBeInTheDocument();
  });

  it('says that money came for a step already paid or reported paid', () => {
    render(<MoneyNotTaken currency="INR" step={stepWith({ duplicatePayment: payment })} />);

    expect(
      screen.getByText(/for a step that was already paid or reported paid/),
    ).toBeInTheDocument();
  });

  it('says that declined money is to be refunded, with the day it was declined', () => {
    render(
      <MoneyNotTaken
        currency="INR"
        step={stepWith({
          latePayment: payment,
          latePaymentDeclinedAt: '2026-12-04T09:00:00+05:30',
        })}
      />,
    );

    expect(screen.getByText(/Declined on/)).toHaveTextContent(/4 Dec 2026.*to be refunded/);
  });
});
