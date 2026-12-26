'use client';

import type { Participant } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import {
  participantActions,
  type ActionMoment,
  type ParticipantAction,
} from '../_lib/participant-actions';

/** What the signed-in user may do to this participant now: the table, asked for the viewer. */
export function useParticipantActionStates(
  participant: Participant,
  moment: ActionMoment,
): ActionState<ParticipantAction>[] {
  const { viewer } = useSession();
  return participantActions(participant, moment, viewer);
}
