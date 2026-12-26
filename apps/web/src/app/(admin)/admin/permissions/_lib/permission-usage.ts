/** Where a permission is used and what it brings along: what the list shows beside its name. */
import type { Permission, Role } from '@oxneer/api';

import { groupByResource } from '@/lib/access/permission-matrix';

/** The permissions of one resource, e.g. everything about banks. */
export interface PermissionGroup {
  /** The names' shared start, e.g. `master.data.banks`; empty for a name without a dot. */
  key: string;
  label: string;
  permissions: Permission[];
}

/** All permissions grouped by resource, in the order of the group labels. */
export function groupedByResource(permissions: readonly Permission[]): PermissionGroup[] {
  // The shared grouping knows a permission by its id, name and label only; what it is given
  // back as is found again by the id.
  const byId = new Map(permissions.map((permission) => [permission.id, permission]));
  return groupByResource([...permissions]).map((group) => ({
    key: group.key,
    label: group.label,
    permissions: group.permissions.flatMap((grouped) => byId.get(grouped.id) ?? []),
  }));
}

/** Permission id → the roles that include it. */
export function rolesByPermission(roles: readonly Role[]): Map<string, Role[]> {
  const map = new Map<string, Role[]>();
  for (const role of roles) {
    for (const permission of role.permissions ?? []) {
      map.set(permission.id, [...(map.get(permission.id) ?? []), role]);
    }
  }
  return map;
}

/**
 * The permissions this one brings along, as the list knows them. A name the list does not hold
 * (the backend may hide a permission from this viewer) is shown by its name.
 */
export function impliedBy(
  permission: Pick<Permission, 'implied'>,
  all: readonly Permission[],
): Pick<Permission, 'name' | 'label'>[] {
  const byName = new Map(all.map((known) => [known.name, known]));
  return permission.implied.map((name) => byName.get(name) ?? { name, label: name });
}

/** Search across label, name and description. */
export function matchesQuery(permission: Permission, query: string): boolean {
  const typed = query.trim().toLowerCase();
  if (!typed) return true;
  return [permission.label, permission.name, permission.description].some((text) =>
    text.toLowerCase().includes(typed),
  );
}

/** The groups with only the permissions the search finds; a group without any is left out. */
export function searchedGroups(groups: readonly PermissionGroup[], query: string) {
  return groups
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter((permission) => matchesQuery(permission, query)),
    }))
    .filter((group) => group.permissions.length > 0);
}

/** The groups with only the permissions no role includes. */
export function unusedIn(groups: readonly PermissionGroup[], usedBy: ReadonlyMap<string, Role[]>) {
  return groups
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter((permission) => !usedBy.has(permission.id)),
    }))
    .filter((group) => group.permissions.length > 0);
}

/** Link that opens a role in the Roles screen's sheet. */
export const roleEditHref = (role: Pick<Role, 'id'>) => `/admin/roles?edit=${role.id}`;
