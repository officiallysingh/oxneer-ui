'use client';

import { useState } from 'react';
import {
  cancelInvitation,
  inviteParticipant,
  removeParticipant,
  revokeParticipation,
  type Participant,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { reasonOf } from '../_lib/end-auction';
import { inviteRefusalOf } from '../_lib/invite';
import {
  actionRefusalOf,
  loginNameOf,
  sentAgainTextOf,
  type ParticipantAction,
} from '../_lib/participant-actions';
import { displayNameOf } from '../_lib/people';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** The dialog that is open, and whom it is about. */
export type AskedAbout =
  | { action: 'cancelInvitation' | 'revoke' | 'remove'; participant: Participant }
  /** Sent less than five minutes ago: `why` is the backend's sentence, with when it may go again. */
  | { action: 'sendAnyway'; participant: Participant; why: string };

/** How an action ended, for the dialog that started it. */
type Outcome = 'done' | 'moved' | 'reason' | 'failed';

/**
 * What a row of the participants does: sending an invitation again, cancelling one, revoking a
 * participation and removing the record. Each of the last three asks first. After a change the
 * participants are read again; after a refusal the whole view is, because a refusal means that
 * the participant or the auction is no longer what the list showed.
 */
export function useParticipantActions(auctionId: string) {
  const queryClient = useQueryClient();
  const [askedAbout, setAskedAbout] = useState<AskedAbout | null>(null);
  /** A reason the backend refused: the revoke dialog shows it at its field. */
  const [reasonRefusal, setReasonRefusal] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());

  const sending = useMutation({
    mutationFn: (invitation: { loginName: string; forceReInvite: boolean }) =>
      inviteParticipant(api, auctionId, invitation),
  });
  const cancellation = useMutation({
    mutationFn: (participantId: string) => cancelInvitation(api, auctionId, participantId),
  });
  const revocation = useMutation({
    mutationFn: (revoke: { participantId: string; reason: string }) =>
      revokeParticipation(api, auctionId, revoke.participantId, revoke.reason),
  });
  const removal = useMutation({
    mutationFn: (participantId: string) => removeParticipant(api, auctionId, participantId),
  });

  const readPeopleAgain = () =>
    void queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) });
  const readViewAgain = () =>
    void queryClient.invalidateQueries({ queryKey: auctionViewQueries.of(auctionId) });

  const markBusy = (participantId: string, isBusy: boolean) =>
    setBusyIds((before) => {
      const after = new Set(before);
      if (isBusy) after.add(participantId);
      else after.delete(participantId);
      return after;
    });

  const close = () => {
    setAskedAbout(null);
    setReasonRefusal(null);
  };

  /** Runs a change to one participant and says how it ended. */
  const change = async (
    participant: Participant,
    run: (participantId: string) => Promise<unknown>,
    doneText: string,
  ): Promise<Outcome> => {
    const participantId = participant.id ?? '';
    markBusy(participantId, true);
    try {
      await run(participantId);
      toast.success(doneText);
      readPeopleAgain();
      return 'done';
    } catch (problem) {
      const refusal = actionRefusalOf(problem, displayNameOf(participant));
      if (refusal?.kind === 'reason') {
        setReasonRefusal(refusal.text);
        return 'reason';
      }
      if (refusal) toast.error(refusal.text);
      else tellProblem(problem);
      readViewAgain();
      return refusal ? 'moved' : 'failed';
    } finally {
      markBusy(participantId, false);
    }
  };

  const send = async (participant: Participant, forceReInvite: boolean): Promise<void> => {
    const loginName = loginNameOf(participant);
    if (!loginName) return;

    const participantId = participant.id ?? '';
    markBusy(participantId, true);
    try {
      await sending.mutateAsync({ loginName, forceReInvite });
      toast.success(sentAgainTextOf(participant));
      readPeopleAgain();
    } catch (problem) {
      const refusal = inviteRefusalOf(problem, displayNameOf(participant));
      if (refusal?.kind === 'send-anyway') {
        setAskedAbout({ action: 'sendAnyway', participant, why: refusal.text });
        return;
      }
      if (refusal) toast.error(refusal.text);
      else tellProblem(problem);
      readViewAgain();
    } finally {
      markBusy(participantId, false);
    }
  };

  /** What a row's menu calls: sending again goes at once, the other three ask first. */
  const ask = (action: ParticipantAction, participant: Participant): void | Promise<void> => {
    if (action === 'sendAgain') return send(participant, false);
    setReasonRefusal(null);
    setAskedAbout({ action, participant });
  };

  const cancelTheInvitation = async (): Promise<void> => {
    if (askedAbout?.action !== 'cancelInvitation') return;
    const { participant } = askedAbout;
    close();
    await change(
      participant,
      (participantId) => cancellation.mutateAsync(participantId),
      `The invitation to ${displayNameOf(participant)} is cancelled. They were not told.`,
    );
  };

  /** Resolves true when the dialog has nothing left to ask: revoked, or no longer revocable. */
  const revoke = async (typedReason: string): Promise<boolean> => {
    if (askedAbout?.action !== 'revoke') return true;
    const { participant } = askedAbout;
    setReasonRefusal(null);
    const outcome = await change(
      participant,
      (participantId) => revocation.mutateAsync({ participantId, reason: reasonOf(typedReason) }),
      `The participation of ${displayNameOf(participant)} is revoked. They are emailed the reason.`,
    );
    return outcome === 'done' || outcome === 'moved';
  };

  const remove = async (): Promise<void> => {
    if (askedAbout?.action !== 'remove') return;
    const { participant } = askedAbout;
    close();
    await change(
      participant,
      (participantId) => removal.mutateAsync(participantId),
      `${displayNameOf(participant)} is removed from this auction.`,
    );
  };

  const sendAnyway = async (): Promise<void> => {
    if (askedAbout?.action !== 'sendAnyway') return;
    const { participant } = askedAbout;
    close();
    await send(participant, true);
  };

  return {
    askedAbout,
    ask,
    close,
    cancelInvitation: cancelTheInvitation,
    revoke,
    reasonRefusal,
    remove,
    sendAnyway,
    busyIds,
  };
}

export type ParticipantActions = ReturnType<typeof useParticipantActions>;
