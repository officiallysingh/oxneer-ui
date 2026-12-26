'use client';

import type { Role } from '@oxneer/api';

import type { PermissionGroups } from '@/lib/access/permission-matrix';

import { RoleActionsMenu, type RoleRowHandlers } from './RoleActionsMenu';
import { CanManage } from './roleColumns';

interface RoleCardProps {
  role: Role;
  groups: PermissionGroups;
  handlers: RoleRowHandlers;
}

/** A role on a phone, where the table has no room: the same data and actions as a row. */
export function RoleCard({ role, groups, handlers }: RoleCardProps) {
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={() => handlers.onOpen(role)}
          className="min-w-0 flex-1 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block font-semibold text-foreground">{role.label}</span>
          <span className="block truncate font-mono text-xs text-muted-foreground">
            {role.name}
          </span>
        </button>
        <RoleActionsMenu role={role} handlers={handlers} variant="card" />
      </div>
      {role.description && <p className="text-[13px] text-muted-foreground">{role.description}</p>}
      <CanManage role={role} groups={groups} />
    </article>
  );
}
