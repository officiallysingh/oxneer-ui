'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Loader2, Plus, Search } from 'lucide-react';
import type { Auctioneer } from '@oxneer/api';
import { Popover, PopoverAnchor, PopoverContent, cn } from '@oxneer/ui';

import { useAuctioneerCandidates } from '../../../_hooks/useAuctioneerCandidates';
import { candidatesToShow } from '../../../_lib/wizard/auctioneers';
import { ListNotRead } from '../ui/ListNotRead';
import { inputClass } from '../ui/wizard-ui';
import { PersonLine } from './PersonLine';

/**
 * The search for someone to name: a field that lists the users who can be named as the person
 * types, with the keyboard of a combobox. Whoever is named already is marked, not offered again.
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
  const listId = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [active, setActive] = useState(0);
  // Asked when the field is first opened, then as the person types.
  const [asked, setAsked] = useState(false);
  const search = useAuctioneerCandidates(typed, asked);
  const { shown, total } = candidatesToShow(search.candidates);

  const show = () => {
    setAsked(true);
    setOpen(true);
  };
  const optionId = (index: number) => `${listId}-option-${index}`;
  const isNamed = (person: Auctioneer) => namedUsernames.includes(person.username);

  const pick = (person: Auctioneer) => {
    if (isNamed(person)) return;
    onPick(person);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'Enter') {
      // Never the form's submit: Enter names the highlighted person.
      event.preventDefault();
      const person = open ? shown[active] : undefined;
      if (person) pick(person);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) {
      show();
      return;
    }
    if (shown.length === 0) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((index) => (index + step + shown.length) % shown.length);
  };

  // Keep the highlighted option in view while arrowing through the list.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, listId]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={anchorRef} className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id={id}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && shown[active] ? optionId(active) : undefined}
            aria-invalid={invalid}
            disabled={full}
            value={typed}
            placeholder={
              full
                ? 'Ten are named: remove one to add another'
                : 'Search by name, username or email'
            }
            onFocus={show}
            onClick={show}
            onChange={(event) => {
              setTyped(event.target.value);
              setActive(0);
              show();
            }}
            onKeyDown={onKeyDown}
            className={cn(inputClass, 'pl-9 pr-9')}
          />
          {search.isSearching && open && (
            <Loader2
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
              aria-hidden
            />
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-(--radix-popover-trigger-width) min-w-[280px] overflow-hidden p-0"
        // Keep focus in the search field so typing keeps filtering.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (event.target instanceof Node && anchorRef.current?.contains(event.target)) {
            event.preventDefault();
          }
        }}
      >
        <div
          id={listId}
          role="listbox"
          aria-label="Users who can be named"
          aria-busy={search.isSearching}
          className="max-h-80 overflow-y-auto overscroll-contain py-1"
        >
          <CandidateOptions
            search={search}
            shown={shown}
            typed={typed}
            active={active}
            optionId={optionId}
            isNamed={isNamed}
            onHover={setActive}
            onPick={pick}
          />
        </div>

        {!search.problem && shown.length > 0 && (
          <p className="border-t border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
            Showing {shown.length} of {total}.
            {total > shown.length ? ' Type a name to narrow the list.' : ''}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

function CandidateOptions({
  search,
  shown,
  typed,
  active,
  optionId,
  isNamed,
  onHover,
  onPick,
}: {
  search: ReturnType<typeof useAuctioneerCandidates>;
  shown: Auctioneer[];
  typed: string;
  active: number;
  optionId: (index: number) => string;
  isNamed: (person: Auctioneer) => boolean;
  onHover: (index: number) => void;
  onPick: (person: Auctioneer) => void;
}) {
  if (search.problem) {
    return (
      <div className="p-2">
        <ListNotRead what="The users who can be named" onReadAgain={search.readAgain} />
      </div>
    );
  }
  if (search.isSearching && shown.length === 0) {
    return [0, 1, 2].map((key) => (
      <div key={key} className="flex items-center gap-3 px-3 py-2">
        <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />
        <span className="flex-1 space-y-1.5">
          <span className="block h-3 w-1/3 animate-pulse rounded bg-muted" />
          <span className="block h-2.5 w-1/2 animate-pulse rounded bg-muted" />
        </span>
      </div>
    ));
  }
  if (shown.length === 0) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground">
        {typed.trim()
          ? `Nobody who can be named matches “${typed.trim()}”. A user can be named when the account is enabled and may answer steps, refund or decide an award.`
          : 'Nobody can be named yet: give a user the auction administrator role first.'}
      </p>
    );
  }
  return shown.map((person, index) => {
    const named = isNamed(person);
    return (
      <div
        key={person.username}
        id={optionId(index)}
        role="option"
        aria-selected={named}
        aria-disabled={named || undefined}
        // Keep focus in the search field while picking.
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => onHover(index)}
        onClick={() => onPick(person)}
        className={cn(
          'flex cursor-pointer items-center gap-3 px-3 py-2',
          index === active && 'bg-muted',
          named && 'cursor-default bg-primary/5',
        )}
      >
        <PersonLine person={person} />
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
            named ? 'bg-success/10 text-success' : 'text-primary',
          )}
        >
          {named ? (
            <>
              <Check className="h-3 w-3" aria-hidden />
              Named
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" aria-hidden />
              Name
            </>
          )}
        </span>
      </div>
    );
  });
}
