'use client';

import { acceptInvitation, type OwnParticipant } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { acceptRefusalOf, declineProofOf, knownCodeOf } from '../_lib/invitation-answer';
import { publicAuctionQueries } from './publicAuctionQueries';
import { useDeclineInvitation, type DeclineInvitation } from './useDeclineInvitation';

/** How an invited person answers their invitation on the auction page. */
export interface InvitationAnswer {
  /** The code the page accepts with; null where the person has to type it. */
  knownCode: string | null;
  accept: (code: string) => void;
  isAccepting: boolean;
  /** What the backend said to the code sent last, where that code was wrong. */
  codeRefusal: string | null;
  /** Declining; null where the person's record does not give what a decline is proven with. */
  declining: DeclineInvitation | null;
}

/** Says a refusal the page has words for in them; "you take part already" is news, not an error. */
function tellWhyNotAccepted(problem: unknown): void {
  const refusal = acceptRefusalOf(problem);
  if (!refusal) return tellProblem(problem);
  // A wrong code is said where the code is typed.
  if (refusal.kind === 'wrong-code') return;
  if (refusal.kind === 'news') toast.info(refusal.text);
  else toast.error(refusal.text);
}

/**
 * Accepting and declining the invitation of the person signed in. The code comes from their
 * record or from the link of the invitation email (`linkCode`), so it is typed only where
 * neither gives it, or the backend called it wrong. Whatever the backend answers, the auction
 * and the record are read again: after an accept the steps are open, and after a refusal the
 * invitation has moved on from what the screen showed.
 */
export function useInvitationAnswer(
  auctionId: string,
  record: OwnParticipant | null,
  linkCode: string | null,
): InvitationAnswer {
  const queryClient = useQueryClient();
  // Every code the backend called wrong: none of them is offered again.
  const [refusedCodes, setRefusedCodes] = useState<readonly string[]>([]);
  const accepting = useMutation({
    mutationFn: (code: string) => acceptInvitation(api, auctionId, code),
    onSuccess: () => toast.success('You accepted the invitation'),
    onError: (problem, code) => {
      if (acceptRefusalOf(problem)?.kind === 'wrong-code') {
        setRefusedCodes((before) => [...before, code]);
      }
      tellWhyNotAccepted(problem);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });
  const declineProof = declineProofOf(record);
  const declining = useDeclineInvitation(auctionId, declineProof, 'AUCTION_PAGE');

  const codeRefusal =
    accepting.isError && acceptRefusalOf(accepting.error)?.kind === 'wrong-code'
      ? acceptRefusalOf(accepting.error)!.text
      : null;
  const code = knownCodeOf(record, linkCode);

  return {
    // A code the backend called wrong is not offered again: the person types the right one.
    knownCode: code !== null && !refusedCodes.includes(code) ? code : null,
    accept: (typedOrKnown) => accepting.mutate(typedOrKnown),
    isAccepting: accepting.isPending,
    codeRefusal,
    declining: declineProof ? declining : null,
  };
}
