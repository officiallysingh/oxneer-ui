import type { AuctionWorkflowStep } from '@oxneer/api/legacy';
import { paymentStepData, resolveStr } from '../../_components/PolicyShared';
import { offsetLabelParts } from './summary';

// Step labels are shared with the participant side, so they live in components/common.
export { WORKFLOW_TYPE_LABEL, stepTitle } from '@/components/common/workflow-steps';

export const WORKFLOW_TYPE_DESCRIPTION: Record<string, string> = {
  TNC_FORM_STEP: 'Agreement to take part in the auction. Participants tick to accept.',
  PARTICIPATION_FORM_STEP: 'Tells you who is taking part, and lets you approve them.',
  BANK_DETAIL_FORM_STEP: 'Where refunds and payouts are sent.',
  PAYMENT_STEP: 'Collects the amount due from the winner.',
  FORM_STEP: 'Extra details participants fill in.',
};

export function isPostStep(step: AuctionWorkflowStep): boolean {
  return (resolveStr(step.phase) || resolveStr(step.policy?.phase)) === 'POST_AUCTION';
}

export function postDeadlineFor(step: AuctionWorkflowStep): string {
  const data = paymentStepData(step);
  const offset = step.offset ?? data.offset;
  const label = offsetLabelParts(offset ?? undefined, 'the close');
  return label ? label.replace('before the close', 'after the close') : 'Opens at the close';
}

export function offsetMinutes(offset: string | undefined): number {
  if (!offset) return 0;
  const days = Number(offset.match(/(\d+)D/)?.[1] ?? 0);
  const hours = Number(offset.match(/(\d+)H/)?.[1] ?? 0);
  const minutes = Number(offset.match(/(\d+)M/)?.[1] ?? 0);
  return days * 1440 + hours * 60 + minutes;
}
