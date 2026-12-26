'use client';

import Link from 'next/link';
import { MailX } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ROUTES } from '@/lib/routes';

import { DeclineInvitationForm } from '../../auctions/_components/DeclineInvitationForm';
import { useDeclineInvitation } from '../../auctions/_hooks/useDeclineInvitation';
import type { EmailLink } from '../_lib/email-link';

type DeclineLink = Extract<EmailLink, { kind: 'DECLINE_INVITATION' }>;

/**
 * Declining an invitation, which needs no sign-in: the address and the code of the email say who
 * declines. A private auction is not shown to a visitor, so the page stands without its details.
 */
export function DeclineInvitation({ link }: { link: DeclineLink }) {
  const { auctionId, emailId, code } = link;
  const declining = useDeclineInvitation(auctionId, { emailId, code });

  if (declining.isDeclined) return <Declined wasBefore={declining.wasDeclinedBefore} />;

  return (
    <div
      data-slot="email-link-decline"
      className="flex min-h-[60vh] items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-lg space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-semibold text-foreground">
            Decline this invitation?
          </h1>
          <p className="text-sm text-muted-foreground">
            You were invited to an auction on Oxneer at{' '}
            <span className="font-medium break-words text-foreground">{emailId}</span>. If you
            decline, the auctioneer is told, with your reason. To take part after all, they would
            have to invite you again.
          </p>
        </div>
        <DeclineInvitationForm
          onDecline={declining.decline}
          isDeclining={declining.isDeclining}
          refusal={declining.refusal}
        />
      </div>
    </div>
  );
}

function Declined({ wasBefore }: { wasBefore: boolean }) {
  return (
    <div
      data-slot="email-link-declined"
      role="status"
      className="flex min-h-[60vh] items-center justify-center px-4"
    >
      <ListEmptyState
        icon={MailX}
        title={wasBefore ? 'This invitation was declined already' : 'You declined the invitation'}
        hint="The auctioneer has been told. To take part after all, ask them to invite you again."
        action={
          <Button asChild variant="outline">
            <Link href={ROUTES.home}>Browse auctions</Link>
          </Button>
        }
      />
    </div>
  );
}
