'use client';

import Link from 'next/link';
import { Ban, Loader2, MoreHorizontal, Pencil, Send, Trash2, type LucideIcon } from 'lucide-react';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';
import Tip from '@/components/common/admin/Tip';
import type { ActionState } from '@/lib/permissions';

import { setupPath } from '../../../_lib/wizard/steps';
import { buttonsOf, menuOf, type AuctionViewAction } from '../_lib/auction-view-actions';

/** The wizard's screen "Review and publish": publishing is decided there, never from a button. */
const REVIEW_STEP = 6;

interface AuctionViewActionsBarProps {
  auctionId: string;
  /** From the view's table of actions: what is not in it is not shown. */
  actions: readonly ActionState<AuctionViewAction>[];
  onCancel: () => void;
  onDelete: () => void;
  /** An action is on its way: the menu waits for it. */
  busy: boolean;
}

interface SetupLink {
  icon: LucideIcon;
  label: string;
  href: (auctionId: string) => string;
  /** The one main action of the view while the auction is being set up. */
  primary?: boolean;
}

const SETUP_LINKS: Partial<Record<AuctionViewAction, SetupLink>> = {
  edit: { icon: Pencil, label: 'Edit setup', href: (id) => setupPath(id) },
  publish: {
    icon: Send,
    label: 'Review and publish',
    href: (id) => setupPath(id, REVIEW_STEP),
    primary: true,
  },
};

const MENU_ENTRIES: Partial<Record<AuctionViewAction, { icon: LucideIcon; label: string }>> = {
  cancel: { icon: Ban, label: 'Cancel auction…' },
  delete: { icon: Trash2, label: 'Delete auction…' },
};

/** A way into the setup; one that is not possible yet stays readable, with its reason. */
function SetupButton({
  auctionId,
  state,
}: {
  auctionId: string;
  state: ActionState<AuctionViewAction>;
}) {
  const link = SETUP_LINKS[state.action];
  if (!link) return null;
  const Icon = link.icon;
  const variant = link.primary ? 'default' : 'outline';

  if (!state.enabled) {
    return (
      <Tip label={state.reason}>
        {/* Not `disabled`: the reason must be reachable by keyboard and by touch. */}
        <Button
          variant={variant}
          size="sm"
          aria-disabled
          className="cursor-not-allowed opacity-50"
          onClick={(event) => event.preventDefault()}
        >
          <Icon />
          {link.label}
          <span className="sr-only">(not available: {state.reason})</span>
        </Button>
      </Tip>
    );
  }

  return (
    <Button asChild variant={variant} size="sm">
      <Link href={link.href(auctionId)}>
        <Icon />
        {link.label}
      </Link>
    </Button>
  );
}

/** The header's actions: buttons into the setup, and a menu for what ends the auction. */
export function AuctionViewActionsBar({
  auctionId,
  actions,
  onCancel,
  onDelete,
  busy,
}: AuctionViewActionsBarProps) {
  const buttons = buttonsOf(actions);
  const menu = menuOf(actions);
  if (buttons.length === 0 && menu.length === 0) return null;

  const run: Partial<Record<AuctionViewAction, () => void>> = {
    cancel: onCancel,
    delete: onDelete,
  };

  return (
    <div data-slot="auction-view-actions" className="flex flex-wrap items-center gap-2">
      {buttons.map((state) => (
        <SetupButton key={state.action} auctionId={auctionId} state={state} />
      ))}
      {menu.length > 0 && (
        <DropdownMenu>
          <Tip label="More actions">
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                aria-label="More actions"
                disabled={busy}
              >
                {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
              </Button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="end" className="w-52">
            {menu.map((state) => {
              const entry = MENU_ENTRIES[state.action];
              const onSelect = run[state.action];
              if (!entry || !onSelect) return null;
              return (
                <ActionMenuItem
                  key={state.action}
                  state={state}
                  icon={entry.icon}
                  label={entry.label}
                  destructive
                  onSelect={onSelect}
                />
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
