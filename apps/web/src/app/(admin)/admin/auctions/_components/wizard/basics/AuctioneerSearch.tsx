'use client';

import { useState } from 'react';
import type { Auctioneer } from '@oxneer/api';

import { useAuctioneerCandidates } from '../../../_hooks/useAuctioneerCandidates';
import { candidatesToShow } from '../../../_lib/wizard/auctioneers';
import { ListNotRead } from '../ui/ListNotRead';
import { SearchPicker } from '../ui/SearchPicker';
import { PersonLine } from './PersonLine';

/**
 * The search for someone to name: it lists the users who can be named as the person types.
 * Whoever is named already is marked, not offered again.
 */
export function AuctioneerSearch({
  id,
  namedUsernames,
  full,
  invalid,
  onPick,
}: {
  /** The id the field's label points at. */
  id: string;
  namedUsernames: string[];
  /** Ten are named: nobody can be added until one is removed. */
  full: boolean;
  invalid: boolean;
  onPick: (person: Auctioneer) => void;
}) {
  const [typed, setTyped] = useState('');
  // Asked when the field is first opened, then as the person types.
  const [asked, setAsked] = useState(false);
  const search = useAuctioneerCandidates(typed, asked);
  const { shown, total } = candidatesToShow(search.candidates);
  const looked = typed.trim();

  const notice = search.problem ? (
    <ListNotRead what="The users who can be named" onReadAgain={search.readAgain} />
  ) : shown.length > 0 || search.isSearching ? null : looked ? (
    `Nobody who can be named matches “${looked}”. A user can be named when the account is enabled and may answer steps, refund or decide an award.`
  ) : (
    'Nobody can be named yet: give a user the auction administrator role first.'
  );

  return (
    <SearchPicker
      id={id}
      className="max-w-md"
      listLabel="Users who can be named"
      placeholder={
        full ? 'Ten are named: remove one to add another' : 'Search by name, username or email'
      }
      disabled={full}
      invalid={invalid}
      typed={typed}
      onTyped={setTyped}
      onOpen={() => setAsked(true)}
      options={shown}
      keyOf={(person) => person.username}
      isPicked={(person) => namedUsernames.includes(person.username)}
      onPick={onPick}
      renderOption={(person) => <PersonLine person={person} />}
      pickWord="Name"
      pickedWord="Named"
      isSearching={search.isSearching}
      notice={notice}
      footer={`Showing ${shown.length} of ${total}.${total > shown.length ? ' Type a name to narrow the list.' : ''}`}
    />
  );
}
