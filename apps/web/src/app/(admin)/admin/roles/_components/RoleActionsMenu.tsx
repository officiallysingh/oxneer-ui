'use client';

import { Fragment } from 'react';
import { Copy, CopyPlus, Eye, MoreVertical, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import type { Role } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';

import { useRoleActionStates } from '../_hooks/useRoleActionStates';
import type { RoleAction } from '../_lib/role-actions';

/** Everything a row or card can do to a role. Built once by the page. */
export interface RoleRowHandlers {
  /** Opens the role: its form for who may change it, the role read-only for everyone else. */
  onOpen: (role: Role) => void;
  onDuplicate: (role: Role) => void;
  onCopyName: (role: Role) => void;
  onDelete: (role: Role) => void;
}

interface MenuEntry {
  icon: LucideIcon;
  label: string;
  run: (handlers: RoleRowHandlers) => (role: Role) => void;
  destructive?: boolean;
}

const ENTRIES: Record<RoleAction, MenuEntry> = {
  view: { icon: Eye, label: 'View role', run: (handlers) => handlers.onOpen },
  edit: { icon: Pencil, label: 'Edit', run: (handlers) => handlers.onOpen },
  duplicate: {
    icon: CopyPlus,
    label: 'Duplicate as new role',
    run: (handlers) => handlers.onDuplicate,
  },
  copyName: { icon: Copy, label: 'Copy name', run: (handlers) => handlers.onCopyName },
  delete: {
    icon: Trash2,
    label: 'Delete role…',
    run: (handlers) => handlers.onDelete,
    destructive: true,
  },
};

const TRIGGER_CLASS = {
  row: 'h-9 w-9 text-muted-foreground hover:text-foreground',
  card: '-my-1.5 -mr-2 h-11 w-11 text-muted-foreground hover:text-foreground',
} as const;

interface RoleActionsMenuProps {
  role: Role;
  handlers: RoleRowHandlers;
  /** `row`: compact ghost trigger. `card`: 44px touch target for phone cards. */
  variant?: 'row' | 'card';
}

/** "⋮" menu with what the signed-in user may do to this role. */
export function RoleActionsMenu({ role, handlers, variant = 'row' }: RoleActionsMenuProps) {
  const states = useRoleActionStates();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={TRIGGER_CLASS[variant]}
          aria-label={`More actions for ${role.label}`}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {states.map((state) => {
          const entry = ENTRIES[state.action];
          return (
            <Fragment key={state.action}>
              {entry.destructive && <DropdownMenuSeparator />}
              <ActionMenuItem
                state={state}
                icon={entry.icon}
                label={entry.label}
                destructive={entry.destructive}
                onSelect={() => entry.run(handlers)(role)}
              />
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
