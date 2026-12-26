'use client';

import Link from 'next/link';
import { MailX } from 'lucide-react';
import { Button, Card } from '@oxneer/ui';

import { ROUTES } from '@/lib/routes';

import { DeclineInvitationForm } from '../../auctions/_components/DeclineInvitationForm';
import { PageNote } from '../../auctions/_components/PageNote';
import { useDeclineInvitation } from '../../auctions/_hooks/useDeclineInvitation';
import type { EmailLink } from '../_lib/email-link';

type DeclineLink = Extract<EmailLink, { kind: 'DECLINE_INVITATION' }>;

/**
 * Declining an invitation, which needs no sign-in: the address and the code of the email say who
 * declines. A private auction is not shown to a visitor, so the page stands without its details.
 */
export function DeclineInvitation({ link }: { link: DeclineLink }) {
  const { auctionId, emailId, code } = link;
  const declining = useDeclineInvitation(auctionId, { emailId, code }, 'LINK');

  if (declining.isDeclined) return <Declined wasBefore={declining.wasDeclinedBefore} />;

  return (
    <div
      data-slot="email-link-decline"
      className="flex min-h-[60vh] items-center justify-center px-4 py-10"
    >
      <Card className="w-full max-w-lg space-y-5 p-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-semibold text-foreground">
            Decline this invitation?
          </h1>
          <p className="text-sm text-muted-foreground">
            This invitation to an auction on Oxneer was sent to{' '}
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
      </Card>
    </div>
  );
}

/** The form went with the button that had the keyboard, so the note's heading takes it. */
function Declined({ wasBefore }: { wasBefore: boolean }) {
  return (
    <PageNote
      data-slot="email-link-declined"
      icon={MailX}
      title={wasBefore ? 'This invitation was declined already' : 'You declined the invitation'}
      takesFocus
      action={
        <Button asChild variant="outline">
          <Link href={ROUTES.home}>Browse auctions</Link>
        </Button>
      }
    >
      <p>The auctioneer has been told. To take part after all, ask them to invite you again.</p>
    </PageNote>
  );
}
