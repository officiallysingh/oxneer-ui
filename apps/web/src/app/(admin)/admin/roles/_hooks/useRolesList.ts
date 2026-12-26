'use client';

import { useMemo } from 'react';
import type { Permission, Role } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { groupPermissions } from '@/lib/access/permission-matrix';

import { permissionQueries } from '../../permissions/_hooks/permissionQueries';
import { roleQueries } from './roleQueries';

const NO_ROLES: Role[] = [];
const NO_PERMISSIONS: Permission[] = [];

/** Every role, and the permissions a role is made of, grouped as the matrix shows them. */
export function useRolesList() {
  const queryClient = useQueryClient();
  const roles = useQuery(roleQueries.list());
  const permissions = useQuery(permissionQueries.list());

  const allPermissions = permissions.data ?? NO_PERMISSIONS;
  const groups = useMemo(() => groupPermissions(allPermissions), [allPermissions]);

  return {
    roles: roles.data ?? NO_ROLES,
    permissions: allPermissions,
    groups,
    /** Whether roles of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: roles.data !== undefined && permissions.data !== undefined,
    isLoading: roles.isPending || permissions.isPending,
    isReading: roles.isFetching || permissions.isFetching,
    /** Why the last read failed. The roles read before, if any, stay. */
    problem: roles.error ?? permissions.error,
    /** Reads everything about roles and permissions again: the list and an open role. */
    refresh: () => {
      void queryClient.invalidateQueries({ queryKey: roleQueries.all });
      void queryClient.invalidateQueries({ queryKey: permissionQueries.all });
    },
  };
}

export type RolesList = ReturnType<typeof useRolesList>;
