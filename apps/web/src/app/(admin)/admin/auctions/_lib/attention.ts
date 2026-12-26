/**
 * What the "Needs attention" block offers for an auction the platform lists as waiting
 * (auctioneer.md, "Auctions that need attention"). The platform names the actions an entry
 * allows; the block shows those the viewer also holds the permission for.
 */
import { nameOf, type AuctionAttention } from '@oxneer/api';

import { P, type Viewer } from '@/lib/permissions';

/**
 * `run`: do now what should have happened by itself. `cancel`: cancel the auction. `step`: a
 * step of the winner waits (to complete, confirm, reject or declare missed): that is decided
 * where the participants are, so the block leads there.
 */
export type AttentionAction = 'run' | 'cancel' | 'step';

type PlatformAction = NonNullable<AuctionAttention['actions']>[number];

const ABOUT_A_STEP: readonly PlatformAction[] = [
  'COMPLETE_STEP',
  'CONFIRM_STEP',
  'REJECT_STEP',
  'DECLARE_DEFAULT',
];

/** The buttons of an entry, in their order. Never one the platform does not name. */
export function attentionActions(entry: AuctionAttention, viewer: Viewer): AttentionAction[] {
  const named = entry.actions ?? [];
  const actions: AttentionAction[] = [];

  if (named.includes('RUN_NOW') && viewer.can(P.auctions.award)) actions.push('run');
  if (named.some((action) => ABOUT_A_STEP.includes(action))) actions.push('step');
  if (named.includes('CANCEL') && viewer.can(P.auctions.cancel)) actions.push('cancel');
  return actions;
}

/** An entry as a list item needs it: the same auction can wait for two things. */
export function attentionKeyOf(entry: AuctionAttention): string {
  const reason = entry.reason ? nameOf(entry.reason) : '';
  return [entry.auctionId, reason, entry.stepId].filter(Boolean).join(':');
}

/**
 * Where an entry's step is decided: the People tab of the auction's view, with the detail of the
 * participant open on the step when the platform names them. The words of the address are the
 * view's (`[id]/view/_hooks/useOpenedParticipant.ts`), which a mail's link uses too.
 */
export function decisionPathOf(
  entry: Pick<AuctionAttention, 'auctionId' | 'participantId' | 'stepId'>,
): string {
  const address = new URLSearchParams({ tab: 'people' });
  if (entry.participantId) {
    address.set('participant', entry.participantId);
    if (entry.stepId) address.set('step', entry.stepId);
  }
  return `/admin/auctions/${entry.auctionId}/view?${address.toString()}`;
}
