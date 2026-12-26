'use client';

import { useCallback, useState } from 'react';

import { useAddressQuery } from './useAddressQuery';

/** `?invite=1` opens "Invite people" at once: where the wizard leads after publishing. */
const INVITE_PARAM = 'invite';

/**
 * Whether the invite form is open. An address that asks for it opens it once, where people can
 * be invited: on an auction that no longer takes invitations the list says why.
 */
export function useInviteDialog(isOffered: boolean) {
  const { searchParams, changeQuery } = useAddressQuery();
  const [isOpen, setIsOpen] = useState(() => isOffered && searchParams.get(INVITE_PARAM) === '1');

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    if (!searchParams.has(INVITE_PARAM)) return;
    // The address no longer asks for it: a reload shows the list, not the form again.
    changeQuery((params) => params.delete(INVITE_PARAM));
  }, [changeQuery, searchParams]);

  return { isOpen, open, close };
}
