'use client';

import Link from 'next/link';
import type { Listing } from '@oxneer/api';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';
import type { ActionState } from '@/lib/permissions';

import { listingHref, stateOf, type ListingAction } from '../../_lib/listing-actions';

/** 44 px on a phone, 36 px with a pointer. */
const ICON_BUTTON = 'h-11 w-11 shrink-0 text-muted-foreground md:h-9 md:w-9';

interface ListingRowActionsProps {
  listing: Listing;
  /** What the viewer is offered for this listing. */
  actions: readonly ActionState<ListingAction>[];
  onDelete: (listing: Listing) => void;
}

/** The buttons at the end of a row and of a card. A reader gets none: the row opens the view. */
export function ListingRowActions({ listing, actions, onDelete }: ListingRowActionsProps) {
  const edit = stateOf(actions, 'edit');
  const remove = stateOf(actions, 'delete');

  return (
    // A press on a button is not a press on the row, which opens the view.
    <div className="flex justify-end gap-0.5" onClick={(event) => event.stopPropagation()}>
      {edit?.enabled && (
        <Tip label="Edit">
          <Button asChild variant="ghost" size="icon" className={ICON_BUTTON}>
            <Link href={listingHref.edit(listing.id)} aria-label={`Edit ${listing.name}`}>
              <Pencil />
            </Link>
          </Button>
        </Tip>
      )}
      {edit && !edit.enabled && (
        <RefusedAction label={`Edit ${listing.name}`} reason={edit.reason} icon={<Pencil />} />
      )}
      {remove?.enabled && (
        <Tip label="Delete">
          <Button
            variant="ghost"
            size="icon"
            className={ICON_BUTTON}
            aria-label={`Delete ${listing.name}`}
            onClick={() => onDelete(listing)}
          >
            <Trash2 />
          </Button>
        </Tip>
      )}
      {remove && !remove.enabled && (
        <RefusedAction label={`Delete ${listing.name}`} reason={remove.reason} icon={<Trash2 />} />
      )}
    </div>
  );
}

interface RefusedActionProps {
  label: string;
  reason: string;
  icon: React.ReactNode;
}

/**
 * An action the viewer may do, but not to this listing. It stays reachable by keyboard, so the
 * reason can be read, and does nothing.
 */
function RefusedAction({ label, reason, icon }: RefusedActionProps) {
  return (
    <Tip label={reason}>
      <Button
        variant="ghost"
        size="icon"
        aria-disabled="true"
        aria-label={`${label}. ${reason}`}
        className={cn(
          ICON_BUTTON,
          'cursor-not-allowed opacity-45 hover:bg-transparent hover:text-muted-foreground',
        )}
      >
        {icon}
      </Button>
    </Tip>
  );
}
