'use client';

import { Copy, Eye, MoreVertical, Pencil, type LucideIcon } from 'lucide-react';
import type { Permission } from '@oxneer/api';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@oxneer/ui';

import { ActionMenuItem } from '@/components/common/admin/ActionMenuItem';

import { usePermissionActionStates } from '../_hooks/usePermissionActionStates';
import type { PermissionAction } from '../_lib/permission-actions';

/** Everything a row can do to a permission. Built once by the page. */
export interface PermissionRowHandlers {
  /** Opens the permission: its form for who may change it, the permission read-only otherwise. */
  onOpen: (permission: Permission) => void;
  onCopyName: (permission: Permission) => void;
}

interface MenuEntry {
  icon: LucideIcon;
  label: string;
  run: (handlers: PermissionRowHandlers) => (permission: Permission) => void;
}

const ENTRIES: Record<PermissionAction, MenuEntry> = {
  edit: { icon: Pencil, label: 'Edit', run: (handlers) => handlers.onOpen },
  view: { icon: Eye, label: 'View details', run: (handlers) => handlers.onOpen },
  copyName: { icon: Copy, label: 'Copy name', run: (handlers) => handlers.onCopyName },
};

interface PermissionActionsMenuProps {
  permission: Permission;
  handlers: PermissionRowHandlers;
}

/** "⋮" menu with what the signed-in user may do to this permission. There is no delete. */
export function PermissionActionsMenu({ permission, handlers }: PermissionActionsMenuProps) {
  const states = usePermissionActionStates(permission);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 text-muted-foreground hover:text-foreground md:h-9 md:w-9"
          aria-label={`More actions for ${permission.label}`}
        >
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {states.map((state) => {
          const entry = ENTRIES[state.action];
          return (
            <ActionMenuItem
              key={state.action}
              state={state}
              icon={entry.icon}
              label={entry.label}
              onSelect={() => entry.run(handlers)(permission)}
            />
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
