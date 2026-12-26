/** The roles list: the backend answers every role at once, so searching and ordering happen here. */
import type { Role } from '@oxneer/api';

export type RolesSort = 'label' | 'permissions' | 'name';

export const DEFAULT_SORT: RolesSort = 'label';

export const SORT_LABELS: Record<RolesSort, string> = {
  label: 'Label A–Z',
  permissions: 'Most permissions',
  name: 'Name',
};

const byLabel = (one: Role, other: Role) => one.label.localeCompare(other.label);
const permissionCount = (role: Role) => role.permissions?.length ?? 0;

const COMPARE: Record<RolesSort, (one: Role, other: Role) => number> = {
  label: byLabel,
  permissions: (one, other) => permissionCount(other) - permissionCount(one) || byLabel(one, other),
  name: (one, other) => one.name.localeCompare(other.name),
};

/** The roles whose label, name or description holds the text typed, in the order chosen. */
export function rolesToShow(roles: readonly Role[], query: string, sort: RolesSort): Role[] {
  const typed = query.trim().toLowerCase();
  const matching = typed
    ? roles.filter((role) =>
        [role.label, role.name, role.description].some((text) =>
          text.toLowerCase().includes(typed),
        ),
      )
    : roles;
  return [...matching].sort(COMPARE[sort]);
}
