'use client';

import { useCallback } from 'react';

import { openTab, type ViewTab } from '../_lib/stage';
import { useAddressQuery } from './useAddressQuery';
import { PARTICIPANT_PARAM, STEP_PARAM } from './useOpenedParticipant';

/**
 * The open tab lives in `?tab=`, so a part of the view can be linked to and survives a reload.
 * Only a tab the view offers now opens: any other address shows the overview. An address that
 * names a participant (`?participant=`, as the auctioneers' emails write it) opens the
 * participants.
 */
export function useViewTab(offered: readonly ViewTab[]) {
  const { searchParams, changeQuery } = useAddressQuery();
  const namesParticipant = searchParams.has(PARTICIPANT_PARAM);
  const tab = openTab(searchParams.get('tab'), offered, namesParticipant);

  const setTab = useCallback(
    (next: string) =>
      changeQuery((params) => {
        if (next === 'overview') params.delete('tab');
        else params.set('tab', next);
        // A participant's detail belongs to the participants: another tab leaves it behind.
        if (next !== 'people') {
          params.delete(PARTICIPANT_PARAM);
          params.delete(STEP_PARAM);
        }
      }),
    [changeQuery],
  );

  return { tab, setTab, namesParticipant };
}
