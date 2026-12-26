import { AlertTriangle, Mail } from 'lucide-react';
import type { Auction, Auctioneer } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { UserAvatar } from '@/components/common/admin/UserAvatar';

import { nameOfAuctioneer } from '../../../../_lib/auction-display';
import { auctioneersOf, notEmailedBecause } from '../../../../_lib/wizard/auctioneers';
import { capitalised, emailingOf, type Emailing } from '../../_lib/overview';
import { OverviewCard } from './OverviewCard';

/** What the card says when the list alone does not: nobody is named, or nobody is emailed any more. */
const NOTICE: Partial<Record<Emailing, { text: string; isWarning: boolean }>> = {
  'nobody-left': {
    text: 'Nobody is emailed about this auction any more: check it regularly.',
    isWarning: true,
  },
  'nobody-named': {
    text: 'Nobody is named yet. The auctioneers are chosen on the Basics screen of the setup.',
    isWarning: false,
  },
};

/**
 * The people emailed when something in this auction waits for a decision, as their accounts
 * read now. They are chosen in the setup and fixed at publishing: here they are only read.
 */
export function AuctioneersCard({ auction }: { auction: Auction }) {
  const people = auctioneersOf(auction);
  const notice = NOTICE[emailingOf(auction)];

  return (
    <OverviewCard
      title="Auctioneers"
      icon={Mail}
      aside={
        people.length > 0 && (
          <span className="text-xs text-muted-foreground">{people.length} named</span>
        )
      }
    >
      {notice && (
        <p
          role={notice.isWarning ? 'alert' : undefined}
          className="flex items-start gap-2 px-4 py-3 text-sm text-foreground"
        >
          {notice.isWarning && (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          )}
          {notice.text}
        </p>
      )}
      {people.length > 0 && (
        <ul aria-label="Auctioneers of this auction" className="divide-y divide-border/40">
          {people.map((person) => (
            <NamedPerson key={person.username} person={person} />
          ))}
        </ul>
      )}
      <p className="px-4 py-3 text-xs text-muted-foreground">
        They are emailed when something in this auction waits for a decision. Being named gives
        nobody a right they don’t have.
      </p>
    </OverviewCard>
  );
}

function NamedPerson({ person }: { person: Auctioneer }) {
  const notEmailed = notEmailedBecause(person);
  const name = nameOfAuctioneer(person);
  // The contact of a deleted account is what it had last, and may be another person's by now.
  const contact = [person.emailId, person.mobileNo].filter(Boolean).join(' · ');

  return (
    <li data-slot="auctioneer" className="flex items-center gap-3 px-4 py-3">
      <UserAvatar
        pictureAddress={person.profilePictureUrl}
        firstName={person.firstName}
        lastName={person.lastName}
        username={person.username}
        size={36}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          {name !== person.username && (
            <span className="truncate text-[13px] text-muted-foreground">@{person.username}</span>
          )}
          {notEmailed && <Pill tone="warning">{capitalised(notEmailed)}</Pill>}
        </p>
        {contact && (
          <p className="truncate text-[13px] text-muted-foreground" title={contact}>
            {person.deleted && 'Last known: '}
            {contact}
          </p>
        )}
      </div>
    </li>
  );
}
