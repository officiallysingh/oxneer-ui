'use client';

import { X } from 'lucide-react';
import type { Auctioneer } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';

import { usePreselectedSelf } from '../../../_hooks/usePreselectedSelf';
import {
  MAX_AUCTIONEERS,
  auctioneerLabel,
  notEmailedBecause,
} from '../../../_lib/wizard/auctioneers';
import { Field } from '../ui/wizard-ui';
import { AuctioneerSearch } from './AuctioneerSearch';
import { PersonLine } from './PersonLine';

/**
 * Who is emailed when something in this auction waits for a decision: one to ten users, searched
 * among those who can be named and saved with the screen by their usernames. On a new auction
 * the signed-in user is named to begin with, when they can be.
 */
export function AuctioneersPicker({
  auctioneers,
  onChange,
  onPreselect = onChange,
  error,
  isNew,
}: {
  auctioneers: Auctioneer[];
  onChange: (auctioneers: Auctioneer[]) => void;
  /** Takes the signed-in user named by the screen itself, where that is no change of the person's. */
  onPreselect?: (auctioneers: Auctioneer[]) => void;
  /** Why they can't be saved: the screen's own check, or the backend's sentence. */
  error?: string;
  /** The auction does not exist yet: the signed-in user is preselected. */
  isNew: boolean;
}) {
  usePreselectedSelf({ enabled: isNew, auctioneers, onChange: onPreselect });

  const remove = (person: Auctioneer) =>
    onChange(auctioneers.filter((named) => named.username !== person.username));

  return (
    <Field
      label="Auctioneers"
      htmlFor="auctioneers"
      error={error}
      hint={`1 to ${MAX_AUCTIONEERS} people. They are emailed when something in this auction waits for a decision. Being named gives nobody a right they don't have.`}
    >
      {auctioneers.length > 0 && (
        <ul
          aria-label="Auctioneers of this auction"
          className="max-w-xl divide-y divide-border rounded-md border border-border"
        >
          {auctioneers.map((person) => (
            <NamedAuctioneer key={person.username} person={person} onRemove={remove} />
          ))}
        </ul>
      )}
      <AuctioneerSearch
        id="auctioneers"
        namedUsernames={auctioneers.map((person) => person.username)}
        full={auctioneers.length >= MAX_AUCTIONEERS}
        invalid={Boolean(error)}
        onPick={(person) => onChange([...auctioneers, person])}
      />
    </Field>
  );
}

function NamedAuctioneer({
  person,
  onRemove,
}: {
  person: Auctioneer;
  onRemove: (person: Auctioneer) => void;
}) {
  const notEmailed = notEmailedBecause(person);

  return (
    <li data-slot="named-auctioneer" className="flex items-center gap-3 px-3 py-2">
      {/* On a phone the mark goes under the person, so the name keeps its width. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <PersonLine person={person} />
        {notEmailed && (
          <Pill tone="warning" className="ml-11 self-start sm:ml-0 sm:self-center">
            {notEmailed}
          </Pill>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-7 w-7 shrink-0"
        aria-label={`Remove ${auctioneerLabel(person)}`}
        onClick={() => onRemove(person)}
      >
        <X className="h-4 w-4" aria-hidden />
      </Button>
    </li>
  );
}
