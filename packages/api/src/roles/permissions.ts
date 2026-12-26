/** Permissions: what a role or a user can be given. They are part of the platform, never made or deleted. */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

/** A permission, with the names of the permissions it brings along (`implied`). */
export type Permission = Schemas['PermissionVM'];
/**
 * What can be changed of a permission: how it is called and described on the screens. Only what
 * is sent is changed, and an empty text counts as not sent. The name is the platform's.
 */
export type PermissionChange = Schemas['PermissionUpdationRQ'];

/** Every permission of the platform. The list is not paged. */
export async function listPermissions(api: Api): Promise<Permission[]> {
  return dataOf(await api.GET('/api/v1/permissions'));
}

/** A permission has no version: the last change wins. */
export async function updatePermission(
  api: Api,
  id: string,
  change: PermissionChange,
): Promise<void> {
  await api.PATCH('/api/v1/permissions/{id}', { params: { path: { id } }, body: change });
}
