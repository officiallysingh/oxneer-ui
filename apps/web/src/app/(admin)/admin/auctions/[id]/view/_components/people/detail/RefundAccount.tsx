'use client';

import { useState } from 'react';
import type { Participant } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { EvidenceFacts, Fact } from './EvidenceFacts';
import { RefundChequeDialog } from './RefundChequeDialog';

interface RefundAccountProps {
  auctionId: string;
  participant: Participant;
  /** The id of the account the step's evidence names. */
  bankDetailId: string;
}

/**
 * The refund account as the participant gave it at the step: a copy that stays whatever they do
 * with the account in their profile. Its details and the cheque are for who may read users' bank
 * details.
 */
export function RefundAccount({ auctionId, participant, bankDetailId }: RefundAccountProps) {
  const { viewer } = useSession();
  const [showsCheque, setShowsCheque] = useState(false);
  const given = participant.bankDetail;

  if (!given || given.id !== bankDetailId) {
    return (
      <p data-slot="refund-account" className="text-sm text-muted-foreground">
        {viewer.can(P.userBankDetails.read)
          ? 'A refund account was given.'
          : 'A refund account was given. Its details are shown to who may read users’ bank details.'}
      </p>
    );
  }

  return (
    <div data-slot="refund-account" className="space-y-2">
      <EvidenceFacts>
        <Fact label="Bank">{given.bankName ?? 'No longer on the platform'}</Fact>
        <Fact label="IFSC">
          <span className="font-mono">{given.ifscCode}</span>
        </Fact>
        <Fact label="Account number">
          <span className="font-mono">{given.accountNo}</span>
        </Fact>
      </EvidenceFacts>
      {participant.username && (
        <Button variant="outline" size="sm" onClick={() => setShowsCheque(true)}>
          View cancelled cheque
        </Button>
      )}
      {showsCheque && participant.username && (
        <RefundChequeDialog
          auctionId={auctionId}
          username={participant.username}
          given={given}
          onClose={() => setShowsCheque(false)}
        />
      )}
    </div>
  );
}
