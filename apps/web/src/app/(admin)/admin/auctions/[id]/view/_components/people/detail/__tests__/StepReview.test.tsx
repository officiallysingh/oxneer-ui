import type { Auction, Participant } from '@oxneer/api';
import { render, screen } from '@testing-library/react';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import type { StepReviewActions } from '../../../../_hooks/useStepReview';
import type { StepDetail } from '../../../../_lib/participant-detail';
import { StepReview } from '../StepReview';

let permissions: Permission[] = [];

jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({
    viewer: viewerOf({ username: 'viewer', permissions } as Parameters<typeof viewerOf>[0]),
  }),
}));

const ASHA = {
  id: 'p1',
  name: 'Asha Rao',
  invitation: { status: { NA: 'Not Applicable' } },
} as unknown as Participant;

const SUBMITTED_DEPOSIT = {
  stepId: 's1',
  name: 'Earnest money deposit',
  type: 'PRE_AUCTION_PAYMENT_STEP',
  phase: 'PRE_AUCTION',
  state: 'SUBMITTED',
  participantOnly: false,
  mandatory: true,
  evidence: null,
  latePayment: null,
  duplicatePayment: null,
  latePaymentDeclinedAt: null,
  missed: false,
} as unknown as StepDetail;

const MOMENT = {
  auction: {
    id: 'a1',
    status: { type: { PUBLISHED: 'Published' } },
    schedule: { startTime: '2026-12-20T10:00:00+05:30' },
    entryClosesAt: '2026-12-20T10:00:00+05:30',
    settings: { timeZone: 'Asia/Kolkata' },
  } as unknown as Auction,
  now: Date.parse('2026-12-19T10:00:00+05:30'),
};

const REVIEW = { busyStepId: null, ask: jest.fn() } as unknown as StepReviewActions;

function show(held: Permission[]) {
  permissions = held;
  render(
    <StepReview participant={ASHA} step={SUBMITTED_DEPOSIT} moment={MOMENT} review={REVIEW} />,
  );
}

describe('StepReview', () => {
  it('offers the two answers to who may review steps', () => {
    show([P.participants.reviewSteps]);

    expect(screen.getByText('Waits for your confirmation.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reject…' })).toBeEnabled();
  });

  it('writes what waits in the text colour: the warning colour is too faint for a sentence in the light theme', () => {
    show([P.participants.reviewSteps]);

    const sentence = screen.getByText('Waits for your confirmation.');

    expect(sentence.closest('.text-warning')).toBeNull();
    expect(sentence.closest('.text-foreground')).not.toBeNull();
  });

  it('offers neither to who may only work on steps: a change is not a review', () => {
    show([P.participants.updateSteps]);

    expect(screen.getByText('Waits for an auctioneer’s confirmation.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject…' })).not.toBeInTheDocument();
  });

  it('offers neither to a reader', () => {
    show([P.participants.read]);

    expect(screen.getByText('Waits for an auctioneer’s confirmation.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
