/** The words and colours of a participant's invitation and steps, for the list and its filters. */
import type { InvitationStatusName, Step, StepStateName } from '@oxneer/api';

import type { PillTone } from '@/components/common/admin/Pill';

interface Look {
  label: string;
  tone: PillTone;
  /** What the value means, for who chooses it as a filter. Short: the filter's list cuts a long line. */
  meaning: string;
}

/** The platform's eight invitation statuses (UI-DESIGN-BRIEF, "Invitation statuses"). */
export const INVITATION_LOOK: Record<InvitationStatusName, Look> = {
  NA: { label: 'Not applicable', tone: 'muted', meaning: 'Joined on their own' },
  ANNOUNCED: {
    label: 'Announced',
    tone: 'info',
    meaning: 'Told about it, not joined yet',
  },
  INVITED: { label: 'Invited', tone: 'info', meaning: 'Invited, not answered yet' },
  ACCEPTED: { label: 'Accepted', tone: 'success', meaning: 'Accepted the invitation' },
  DECLINED: { label: 'Declined', tone: 'warning', meaning: 'Declined the invitation' },
  EXPIRED: { label: 'Expired', tone: 'muted', meaning: 'Did not answer in time' },
  CANCELLED: { label: 'Cancelled', tone: 'muted', meaning: 'Invitation taken back' },
  REVOKED: { label: 'Revoked', tone: 'destructive', meaning: 'Taken out of the auction' },
};

/** The five states of a step for one participant. */
export const STEP_STATE_LOOK: Record<StepStateName, Look> = {
  PENDING: { label: 'Pending', tone: 'muted', meaning: 'Not done yet' },
  SUBMITTED: { label: 'Submitted', tone: 'warning', meaning: 'Waits for your confirmation' },
  REJECTED: { label: 'Rejected', tone: 'destructive', meaning: 'Sent back to the participant' },
  SKIPPED: { label: 'Skipped', tone: 'muted', meaning: 'An optional step left out' },
  COMPLETED: { label: 'Completed', tone: 'success', meaning: 'Done' },
};

/** The name of the step with this id, as the auction's setup has it. */
export function stepNameOf(steps: readonly Step[] | undefined, stepId: string): string {
  return steps?.find((step) => step.id === stepId)?.name ?? 'One step';
}

/** "Asha Rao" → first "Asha", last "Rao": what the avatar draws its initials from. */
export function initialsSourceOf(name: string): { first: string; last?: string } {
  const words = name.trim().split(/\s+/);
  return { first: words[0] ?? '', last: words.length > 1 ? words[words.length - 1] : undefined };
}
