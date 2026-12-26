'use client';

import { useMemo } from 'react';
import type { Permission, Role } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { permissionQueries } from '@/app/(admin)/admin/permissions/_hooks/permissionQueries';
import { roleQueries } from '@/app/(admin)/admin/roles/_hooks/roleQueries';
import type { CheckListOption } from '@/components/common/admin/SearchableCheckList';

const NO_ROLES: Role[] = [];
const NO_PERMISSIONS: Permission[] = [];
const COULD_NOT_READ = 'Couldn’t load roles and permissions. Try again.';

/**
 * Every role (with its permissions) and every permission, with the options of the pickers that
 * choose among them. The Users screens share the reads with the Roles and the Permissions screens.
 */
export function useAccessCatalog() {
  const rolesRead = useQuery(roleQueries.list());
  const permissionsRead = useQuery(permissionQueries.list());
  const roles = rolesRead.data ?? NO_ROLES;
  const permissions = permissionsRead.data ?? NO_PERMISSIONS;

  const roleOptions = useMemo<CheckListOption[]>(
    () => roles.map((role) => ({ value: role.id, label: role.label, sublabel: role.name })),
    [roles],
  );
  const permissionOptions = useMemo<CheckListOption[]>(
    () =>
      permissions.map((permission) => ({
        value: permission.id,
        label: permission.label,
        sublabel: permission.name,
      })),
    [permissions],
  );
  // What was read before stays shown when a later read fails.
  const neverRead =
    (rolesRead.isError && rolesRead.data === undefined) ||
    (permissionsRead.isError && permissionsRead.data === undefined);

  return {
    roles,
    permissions,
    roleOptions,
    permissionOptions,
    error: neverRead ? COULD_NOT_READ : null,
  };
}

export type AccessCatalog = ReturnType<typeof useAccessCatalog>;
