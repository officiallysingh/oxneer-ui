'use client';

import { InvitationActionCard } from '@/components/common/auction/InvitationActionCard';

import type { EmailLink } from '../_lib/email-link';

type DeclineLink = Extract<EmailLink, { kind: 'DECLINE_INVITATION' }>;

/**
 * Declining an invitation, which needs no sign-in: the address and the code of the email say who
 * declines. A private auction is not shown to a visitor, so the card stands without its details.
 */
export function DeclineInvitation({ link }: { link: DeclineLink }) {
  return (
    <div
      data-slot="email-link-decline"
      className="flex min-h-[60vh] items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-lg">
        <InvitationActionCard
          auctionId={link.auctionId}
          auction={null}
          link={{ action: 'decline', emailId: link.emailId, code: link.code }}
        />
      </div>
    </div>
  );
}
