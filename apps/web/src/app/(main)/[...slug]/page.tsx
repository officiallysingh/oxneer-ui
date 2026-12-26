'use client';

import { use } from 'react';

import { DamagedLink } from './_components/DamagedLink';
import { DeclineInvitation } from './_components/DeclineInvitation';
import { FollowEmailLink } from './_components/FollowEmailLink';
import { emailLinkOf, pageOf } from './_lib/email-link';

/**
 * Where the links of the backend's emails land: `/<Base64 of a path>`. Base64 holds slashes, so
 * the route catches every address no other page answers, however many parts it has.
 */
export default function EmailLinkPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = use(params);
  const link = emailLinkOf(slug);

  if (link.kind === 'DAMAGED') return <DamagedLink />;
  if (link.kind === 'DECLINE_INVITATION') return <DeclineInvitation link={link} />;
  return <FollowEmailLink page={pageOf(link)} isForStaff={link.kind === 'AUCTION_ADMIN'} />;
}
