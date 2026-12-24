'use client';

import type { ReactNode } from 'react';
import { type AuctionVM, type AuctionWorkflowStep } from '@oxneer/api/legacy';
import { resolveStr } from '@/components/common/admin/format';
import { stepTitle, stepTypeLabel } from '@/components/common/workflow-steps';
// eslint-disable-next-line no-restricted-imports -- across areas, known since T00-18: track 40 replaces this when it rebuilds the auction page
import { WorkflowStagesTimeline } from '@/app/(admin)/admin/auctions/_components/timeline/WorkflowStagesTimeline';
// eslint-disable-next-line no-restricted-imports -- across areas, known since T00-18: track 40 replaces this when it rebuilds the auction page
import type { TimelineNode } from '@/app/(admin)/admin/auctions/_components/timeline/types';
// eslint-disable-next-line no-restricted-imports -- across areas, known since T00-18: track 40 replaces this when it rebuilds the auction page
import {
  stepTypeMeta,
  PaymentStepDetails,
  BankDetailStepDetails,
  ParticipationFormStepDetails,
  TnCStepDetails,
  FormStepDetails,
} from '@/app/(admin)/admin/auctions/_components/WorkflowStepDetails';

// ── Workflow timeline section ─────────────────────────────────────────────────

function publicWorkflowPhase(step: AuctionWorkflowStep): 'PRE_AUCTION' | 'POST_AUCTION' {
  return resolveStr(step.phase) === 'POST_AUCTION' || step.postPayment === true
    ? 'POST_AUCTION'
    : 'PRE_AUCTION';
}

function publicStepDetails(step: AuctionWorkflowStep): ReactNode {
  switch (resolveStr(step.type)) {
    case 'PAYMENT_STEP':
      return <PaymentStepDetails step={step} />;
    case 'BANK_DETAIL_FORM_STEP':
      return <BankDetailStepDetails />;
    case 'PARTICIPATION_FORM_STEP':
      return <ParticipationFormStepDetails step={step} />;
    case 'TNC_FORM_STEP':
      return <TnCStepDetails step={step} />;
    case 'FORM_STEP':
      return <FormStepDetails step={step} />;
    default:
      return null;
  }
}

function buildPublicWorkflowNodes(workflow: AuctionWorkflowStep[]): TimelineNode[] {
  return [...workflow]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((step, index) => {
      const type = resolveStr(step.type);
      const meta = stepTypeMeta(type);
      const details = publicStepDetails(step);

      return {
        id: step.id ?? `public-workflow-step-${index}`,
        label: stepTypeLabel(type),
        Icon: meta.Icon,
        dotClass: meta.dot,
        labelClass: meta.text,
        borderClass: meta.border,
        title: stepTitle(step),
        subs: step.description ? [step.description] : [],
        details,
      };
    });
}

export function PublicWorkflow({
  workflow,
  auction,
}: {
  workflow: AuctionWorkflowStep[];
  auction: AuctionVM;
}) {
  const preAuctionNodes = buildPublicWorkflowNodes(
    workflow.filter((step) => publicWorkflowPhase(step) === 'PRE_AUCTION'),
  );
  const postAuctionNodes = buildPublicWorkflowNodes(
    workflow.filter((step) => publicWorkflowPhase(step) === 'POST_AUCTION'),
  );

  return (
    <section aria-labelledby="participation-steps" className="space-y-5">
      <div>
        <h2 id="participation-steps" className="font-display text-xl font-semibold text-foreground">
          Participation steps
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          What you complete before the auction starts, and after it closes.
        </p>
      </div>

      <WorkflowStagesTimeline
        preAuctionNodes={preAuctionNodes}
        postAuctionNodes={postAuctionNodes}
        auction={auction}
      />
    </section>
  );
}
