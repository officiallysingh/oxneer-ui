'use client';

import { Pencil } from 'lucide-react';
import type { User } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { useUserActionStates } from '../_hooks/useUserActionStates';
import { isOffered } from '../_lib/user-actions';
import { UserActionsMenu, type UserRowHandlers } from './UserActionsMenu';

/** The end of a row: the edit button, for who may change the user, and the menu of the rest. */
export function UserRowActions({ user, handlers }: { user: User; handlers: UserRowHandlers }) {
  const states = useUserActionStates(user);

  return (
    <div className="flex justify-end gap-0.5">
      {isOffered(states, 'edit') && (
        <Tip label="Edit user">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            onClick={() => handlers.onEdit(user)}
            aria-label={`Edit ${user.username}`}
          >
            <Pencil />
          </Button>
        </Tip>
      )}
      <UserActionsMenu user={user} handlers={handlers} />
    </div>
  );
}
