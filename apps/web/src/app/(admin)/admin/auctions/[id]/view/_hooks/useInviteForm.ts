'use client';

import { useState } from 'react';
import { inviteParticipant, type InvitationRequest } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  EMPTY_INVITE_FORM,
  fieldProblemsOf,
  invitationRequestOf,
  inviteRefusalOf,
  type InviteFieldProblems,
  type InviteForm,
  type InviteRefusal,
} from '../_lib/invite';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** Who the form names, for a sentence: the user's name, or the email typed. */
function whoOf(form: InviteForm): string {
  if (!form.picked) return form.typed.trim();
  const name = [form.picked.firstName, form.picked.lastName].filter(Boolean).join(' ');
  return name || form.picked.username;
}

/**
 * The form that invites one person after another: what is typed, who was invited in this
 * sitting, and how the last refusal is said. An invitation that was sent shows in the list at
 * once; one sent less than five minutes ago can be sent anyway.
 */
export function useInviteForm(auctionId: string) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<InviteForm>(EMPTY_INVITE_FORM);
  const [invited, setInvited] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<InviteRefusal | null>(null);
  const [fieldProblems, setFieldProblems] = useState<InviteFieldProblems>({});

  const invitation = useMutation({
    mutationFn: (request: InvitationRequest) => inviteParticipant(api, auctionId, request),
  });
  const request = invitationRequestOf(form);

  const change = (patch: Partial<InviteForm>) => {
    setForm((before) => ({ ...before, ...patch }));
    setRefusal(null);
    setFieldProblems({});
  };

  const showRefusal = (error: unknown, who: string) => {
    const said = inviteRefusalOf(error, who);
    const atFields = fieldProblemsOf(error);
    setRefusal(said);
    setFieldProblems(atFields);
    // Invitations have closed: the auction is read again, and the view takes the offer away.
    if (said?.kind === 'closed') {
      void queryClient.invalidateQueries({ queryKey: auctionViewQueries.of(auctionId) });
    }
    if (!said && Object.keys(atFields).length === 0) tellProblem(error);
  };

  const send = async ({ anyway = false } = {}) => {
    if (!request || invitation.isPending) return;
    const who = whoOf(form);
    try {
      await invitation.mutateAsync(anyway ? { ...request, forceReInvite: true } : request);
    } catch (error) {
      showRefusal(error, who);
      return;
    }
    toast.success(`Invitation sent to ${who}`);
    setInvited((before) => [...before.filter((earlier) => earlier !== who), who]);
    setForm(EMPTY_INVITE_FORM);
    setRefusal(null);
    setFieldProblems({});
    await queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) });
  };

  return {
    form,
    change,
    /** Whether the form names someone it can invite. */
    canSend: request !== null,
    isSending: invitation.isPending,
    send: () => send(),
    sendAnyway: () => send({ anyway: true }),
    refusal,
    fieldProblems,
    /** The people invited since the form was opened, in the order they were. */
    invited,
  };
}

export type InviteFormState = ReturnType<typeof useInviteForm>;
