'use client';

import { Pencil } from 'lucide-react';
import type { Role } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { useRoleActionStates } from '../_hooks/useRoleActionStates';
import { isOffered } from '../_lib/role-actions';
import { RoleActionsMenu, type RoleRowHandlers } from './RoleActionsMenu';

/** The buttons at the end of a row: Edit for who may, and the menu. */
export function RoleRowActions({ role, handlers }: { role: Role; handlers: RoleRowHandlers }) {
  const states = useRoleActionStates();

  return (
    <div className="flex justify-end gap-0.5">
      {isOffered(states, 'edit') && (
        <Tip label="Edit">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            aria-label={`Edit ${role.label}`}
            onClick={() => handlers.onOpen(role)}
          >
            <Pencil />
          </Button>
        </Tip>
      )}
      <RoleActionsMenu role={role} handlers={handlers} />
    </div>
  );
}
