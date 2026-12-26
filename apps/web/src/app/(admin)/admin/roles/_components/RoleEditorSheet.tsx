'use client';

import type { Role } from '@oxneer/api';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';
import type { PermissionGroups } from '@/lib/access/permission-matrix';

import { roleQueries } from '../_hooks/roleQueries';
import type { RoleFormValues } from '../_lib/role-form';
import { RoleCreateForm } from './role-form/RoleCreateForm';
import { RoleEditForm } from './role-form/RoleEditForm';
import { RoleFormSkeleton } from './role-form/RoleFormFrame';
import { RoleReadOnlyView } from './role-form/RoleReadOnlyView';

/** What the sheet shows: a new role (optionally prefilled), or a role there is. */
export type RoleEditorTarget =
  { mode: 'create'; initial?: Partial<RoleFormValues> } | { mode: 'open'; id: string };

interface RoleEditorSheetProps {
  /** null closes the sheet. */
  target: RoleEditorTarget | null;
  /** Whether the viewer may create and change roles; a role is shown read-only otherwise. */
  mayManage: boolean;
  roles: readonly Role[];
  groups: PermissionGroups;
  totalPermissions: number;
  onClose: () => void;
  /** Switches the sheet to a role there is (from the "name taken" hint). */
  onOpenRole: (role: Role) => void;
}

const keyOf = (target: RoleEditorTarget) => (target.mode === 'open' ? target.id : 'create');

/** Side sheet for creating, changing or looking at a role, with the permission matrix. */
export function RoleEditorSheet({ target, onClose, ...rest }: RoleEditorSheetProps) {
  return (
    <Sheet open={!!target} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-[680px]"
      >
        {target?.mode === 'create' && (
          <RoleCreateForm
            initial={target.initial}
            roles={rest.roles}
            groups={rest.groups}
            totalPermissions={rest.totalPermissions}
            onCreated={onClose}
            onCancel={onClose}
            onOpenRole={rest.onOpenRole}
          />
        )}
        {target?.mode === 'open' && <OpenedRole key={keyOf(target)} id={target.id} {...rest} />}
      </SheetContent>
    </Sheet>
  );
}

type OpenedRoleProps = Omit<RoleEditorSheetProps, 'target' | 'onClose' | 'onOpenRole'> & {
  id: string;
};

/** Reads the role with its version, then shows its form, or the role read-only. */
function OpenedRole({ id, mayManage, roles, groups, totalPermissions }: OpenedRoleProps) {
  const read = useQuery(roleQueries.detail(id));

  // The form stays once it is there: a later read that fails must not take away what was typed.
  if (!read.data) {
    if (!read.isError) return <RoleFormSkeleton />;
    return (
      <div className="flex flex-1 flex-col justify-center">
        <SheetTitle className="sr-only">Role</SheetTitle>
        <SheetDescription className="sr-only">The role could not be shown.</SheetDescription>
        <ProblemState problem={read.error} what="role" onRetry={() => void read.refetch()} />
      </div>
    );
  }

  if (!mayManage) return <RoleReadOnlyView role={read.data.data} groups={groups} />;
  return (
    <RoleEditForm
      id={id}
      opened={read.data}
      roles={roles}
      groups={groups}
      totalPermissions={totalPermissions}
    />
  );
}
