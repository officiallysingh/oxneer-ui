/** Permissions: what a role or a user can be given. They are part of the platform, never made or deleted. */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

/** A permission, with the names of the permissions it brings along (`implied`). */
export type Permission = Schemas['PermissionVM'];

/** Every permission of the platform. The list is not paged. */
export async function listPermissions(api: Api): Promise<Permission[]> {
  return dataOf(await api.GET('/api/v1/permissions'));
}
