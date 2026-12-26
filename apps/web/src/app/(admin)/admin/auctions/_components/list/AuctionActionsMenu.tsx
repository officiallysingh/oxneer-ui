'use client';

import { Fragment } from 'react';
import {
  Ban,
  CalendarClock,
  Eye,
  Loader2,
  MoreVertical,
  Pencil,
  Send,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { Auction } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';

import { useAuctionActionStates } from '../../_hooks/useAuctionActionStates';
import type { AuctionAction } from '../../_lib/auction-actions';
import { auctionTitle } from '../../_lib/auction-display';

/** Everything a row or card can do to an auction. Built once by the page. */
export interface AuctionRowHandlers {
  onView: (auction: Auction) => void;
  onEdit: (auction: Auction) => void;
  onSchedule: (auction: Auction) => void;
  /** Opens the review: an auction is published there, where what it freezes can be read first. */
  onReviewAndPublish: (auction: Auction) => void;
  onCancel: (auction: Auction) => void;
  onDelete: (auction: Auction) => void;
  busyIds: ReadonlySet<string>;
}

interface MenuEntry {
  icon: LucideIcon;
  label: string;
  run: (handlers: AuctionRowHandlers) => (auction: Auction) => void;
  /** Ends the auction: drawn in the destructive colour, below a separator. */
  destructive?: boolean;
}

const ENTRIES: Record<AuctionAction, MenuEntry> = {
  view: { icon: Eye, label: 'View details', run: (handlers) => handlers.onView },
  edit: { icon: Pencil, label: 'Edit setup', run: (handlers) => handlers.onEdit },
  schedule: { icon: CalendarClock, label: 'Set schedule', run: (handlers) => handlers.onSchedule },
  publish: {
    icon: Send,
    label: 'Review and publish',
    run: (handlers) => handlers.onReviewAndPublish,
  },
  cancel: {
    icon: Ban,
    label: 'Cancel auction…',
    run: (handlers) => handlers.onCancel,
    destructive: true,
  },
  delete: {
    icon: Trash2,
    label: 'Delete auction…',
    run: (handlers) => handlers.onDelete,
    destructive: true,
  },
};

const TRIGGER_CLASS = {
  row: 'h-9 w-9 text-muted-foreground hover:text-foreground',
  card: '-my-1.5 -mr-2 h-11 w-11 text-muted-foreground hover:text-foreground',
} as const;

interface AuctionActionsMenuProps {
  auction: Auction;
  handlers: AuctionRowHandlers;
  /** `row`: compact ghost trigger. `card`: 44px touch target for phone cards. */
  variant?: 'row' | 'card';
}

/** "⋮" menu with what the signed-in user may do to this auction in its status. */
export function AuctionActionsMenu({
  auction,
  handlers,
  variant = 'row',
}: AuctionActionsMenuProps) {
  const states = useAuctionActionStates(auction);
  const busy = handlers.busyIds.has(auction.id);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={TRIGGER_CLASS[variant]}
          aria-label={`More actions for ${auctionTitle(auction)}`}
          disabled={busy}
        >
          {busy ? <Loader2 className="animate-spin" /> : <MoreVertical />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {states.map((state, index) => {
          const entry = ENTRIES[state.action];
          const startsTheEndingActions =
            entry.destructive && !ENTRIES[states[index - 1]?.action ?? 'view'].destructive;
          return (
            <Fragment key={state.action}>
              {startsTheEndingActions && <DropdownMenuSeparator />}
              <ActionMenuItem
                state={state}
                icon={entry.icon}
                label={entry.label}
                destructive={entry.destructive}
                onSelect={() => entry.run(handlers)(auction)}
              />
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
