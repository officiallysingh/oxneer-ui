'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/**
 * `?participant=<id>&step=<stepId>`: the participant whose detail is open, and the step it
 * opens on. `participant` is the id of the participant's record in the auction, `step` the id
 * of a step of the auction's workflow; both are what the auctioneers' emails name.
 */
export const PARTICIPANT_PARAM = 'participant';
export const STEP_PARAM = 'step';

/** The address of the view's People tab with a participant's detail open on a step. */
export function addressOfOpenedStep(
  viewPath: string,
  participantId: string,
  stepId: string,
): string {
  const params = new URLSearchParams({
    tab: 'people',
    [PARTICIPANT_PARAM]: participantId,
    [STEP_PARAM]: stepId,
  });
  return `${viewPath}?${params.toString()}`;
}

/**
 * Whose detail is open, kept in the address: a reload, a link from the auctions list and a link
 * from an email all open the same participant on the same step.
 */
export function useOpenedParticipant() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const participantId = searchParams.get(PARTICIPANT_PARAM);
  const stepId = searchParams.get(STEP_PARAM);

  const goTo = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      change(params);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const open = useCallback(
    (id: string, onStepId?: string) =>
      goTo((params) => {
        params.set(PARTICIPANT_PARAM, id);
        if (onStepId) params.set(STEP_PARAM, onStepId);
        else params.delete(STEP_PARAM);
      }),
    [goTo],
  );

  const close = useCallback(
    () =>
      goTo((params) => {
        params.delete(PARTICIPANT_PARAM);
        params.delete(STEP_PARAM);
        // An email's link names no tab: the participant named it. Closing stays where the
        // detail was, on the participants.
        params.set('tab', 'people');
      }),
    [goTo],
  );

  return { participantId, stepId, open, close };
}
