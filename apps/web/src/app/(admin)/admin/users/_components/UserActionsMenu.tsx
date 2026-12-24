'use client';

import { Fragment } from 'react';
import {
  Eye,
  KeyRound,
  Loader2,
  LockOpen,
  MoreVertical,
  Power,
  PowerOff,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';

import { useUserActionStates } from '../_hooks/useUserActionStates';
import type { UserAction } from '../_lib/user-actions';

/** Everything a row, card or drawer can do to a user. Built once by the page. */
export interface UserRowHandlers {
  onView: (user: User) => void;
  onEdit: (user: User) => void;
  onManageAccess: (user: User) => void;
  onResetPassword: (user: User) => void;
  onToggleEnabled: (user: User) => void;
  onUnlock: (user: User) => void;
  onDelete: (user: User) => void;
  busyIds: ReadonlySet<string>;
}

type MenuHandlers = Omit<UserRowHandlers, 'onView'> & Partial<Pick<UserRowHandlers, 'onView'>>;

interface MenuEntry {
  icon: LucideIcon;
  label: string;
  /** What the item does; undefined when this menu has no handler for it. */
  run: (handlers: MenuHandlers) => ((user: User) => void) | undefined;
  destructive?: boolean;
}

/** The menu's items. Editing is not among them: it has a button of its own wherever a menu is. */
const ENTRIES: Partial<Record<UserAction, MenuEntry>> = {
  view: { icon: Eye, label: 'View details', run: (handlers) => handlers.onView },
  manageAccess: {
    icon: ShieldCheck,
    label: 'Manage access',
    run: (handlers) => handlers.onManageAccess,
  },
  resetPassword: {
    icon: KeyRound,
    label: 'Reset password',
    run: (handlers) => handlers.onResetPassword,
  },
  unlock: { icon: LockOpen, label: 'Unlock account', run: (handlers) => handlers.onUnlock },
  disable: {
    icon: PowerOff,
    label: 'Disable account',
    run: (handlers) => handlers.onToggleEnabled,
  },
  enable: { icon: Power, label: 'Enable account', run: (handlers) => handlers.onToggleEnabled },
  delete: {
    icon: Trash2,
    label: 'Delete user…',
    run: (handlers) => handlers.onDelete,
    destructive: true,
  },
};

/** The page shows these as buttons beside the menu. */
const BUTTONS_OF_THE_PAGE: readonly UserAction[] = ['resetPassword'];

const TRIGGER_CLASS = {
  row: 'h-9 w-9 text-muted-foreground hover:text-foreground',
  card: '-my-1.5 -mr-2 h-11 w-11 text-muted-foreground hover:text-foreground',
  page: undefined,
} as const;

interface UserActionsMenuProps {
  user: User;
  /** `onView` is optional here: without it the "View details" item is hidden. */
  handlers: MenuHandlers;
  /**
   * `row`: compact ghost trigger. `card`: 44px touch target for phone cards.
   * `page`: outlined trigger; items the page already shows as buttons are hidden.
   */
  variant?: 'row' | 'card' | 'page';
}

/** "⋮" menu with what the signed-in user may do to this user. */
export function UserActionsMenu({ user, handlers, variant = 'row' }: UserActionsMenuProps) {
  const states = useUserActionStates(user);
  const busy = handlers.busyIds.has(user.id);
  const onPage = variant === 'page';

  const items = states.flatMap((state) => {
    const entry = ENTRIES[state.action];
    const run = entry?.run(handlers);
    if (!entry || !run) return [];
    if (onPage && BUTTONS_OF_THE_PAGE.includes(state.action)) return [];
    return [{ state, entry, run }];
  });
  if (items.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={onPage ? 'outline' : 'ghost'}
          size="icon"
          className={TRIGGER_CLASS[variant]}
          aria-label={`More actions for ${user.username}`}
          disabled={busy}
        >
          {busy ? <Loader2 className="animate-spin" /> : <MoreVertical />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map(({ state, entry, run }) => (
          <Fragment key={state.action}>
            {entry.destructive && items.length > 1 && <DropdownMenuSeparator />}
            <ActionMenuItem
              state={state}
              icon={entry.icon}
              label={entry.label}
              destructive={entry.destructive}
              onSelect={() => run(user)}
            />
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
