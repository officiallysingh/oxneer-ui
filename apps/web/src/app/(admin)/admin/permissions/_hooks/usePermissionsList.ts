'use client';

import { useMemo } from 'react';
import type { Permission, Role } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { roleQueries } from '../../roles/_hooks/roleQueries';
import { groupedByResource, rolesByPermission } from '../_lib/permission-usage';
import { permissionQueries } from './permissionQueries';

const NO_PERMISSIONS: Permission[] = [];
const NO_ROLES: Role[] = [];

/**
 * Every permission, grouped by resource, and the roles each is part of. The roles are read only
 * for a viewer who may read roles: changing permissions does not bring that along.
 */
export function usePermissionsList() {
  const queryClient = useQueryClient();
  const { viewer } = useSession();
  const showsRoles = viewer.can(P.roles.read);
  const permissions = useQuery(permissionQueries.list());
  const roles = useQuery({ ...roleQueries.list(), enabled: showsRoles });

  const allPermissions = permissions.data ?? NO_PERMISSIONS;
  const allRoles = roles.data ?? NO_ROLES;
  const groups = useMemo(() => groupedByResource(allPermissions), [allPermissions]);
  const usedBy = useMemo(() => rolesByPermission(allRoles), [allRoles]);
  const rolesArePending = showsRoles && roles.isPending;

  return {
    permissions: allPermissions,
    groups,
    /** Whether the viewer is shown the roles a permission is part of. */
    showsRoles,
    /** Permission id → the roles that include it. Empty for a viewer who may not read roles. */
    usedBy,
    /** Whether permissions of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: permissions.data !== undefined && !rolesArePending,
    isLoading: permissions.isPending || rolesArePending,
    isReading: permissions.isFetching || (showsRoles && roles.isFetching),
    /** Why the last read failed. What was read before, if anything, stays. */
    problem: permissions.error ?? (showsRoles ? roles.error : null),
    refresh: () => {
      void queryClient.invalidateQueries({ queryKey: permissionQueries.all });
      if (showsRoles) void queryClient.invalidateQueries({ queryKey: roleQueries.all });
    },
  };
}

export type PermissionsList = ReturnType<typeof usePermissionsList>;
