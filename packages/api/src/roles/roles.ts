/**
 * Roles: named sets of permissions. Everybody who may read them reads them; only the superadmin
 * and system-level users create, change and delete one (403 for everyone else).
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, versioned, written, type Versioned, type Written } from '../versioned';

/** A role as every read here answers it: with its permissions. */
export type Role = Schemas['RoleVM'];
/** `permissions` are ids, and at least one: a role without a permission is refused. */
export type RoleCreation = Schemas['RoleCreationRQ'];
/**
 * A partial change: only what is sent is changed. An empty text and an empty list count as not
 * sent, so a description cannot be taken away and the last permission cannot be removed.
 */
export type RoleChange = Schemas['RoleUpdationRQ'];

/** Every role with its permissions. The list is not paged. */
export async function listRoles(api: Api): Promise<Role[]> {
  const answer = await api.GET('/api/v1/roles', { params: { header: { 'x-expand': true } } });
  return dataOf(answer);
}

export async function getRole(api: Api, id: string): Promise<Versioned<Role>> {
  const answer = await api.GET('/api/v1/roles/{id}', {
    params: { path: { id }, header: { 'x-expand': true } },
  });
  return versioned(answer);
}

/** A name, a label or a description another role has is a 409 `conflict` that names no field. */
export async function createRole(api: Api, role: RoleCreation): Promise<Written> {
  return written(await api.POST('/api/v1/roles', { body: role }));
}

/**
 * `ifMatch` is the `etag` the form was filled from; a newer role answers 409 `resource-changed`.
 * Other permissions end the sessions of everyone who holds the role.
 */
export async function updateRole(
  api: Api,
  id: string,
  change: RoleChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/roles/{id}', {
    params: { path: { id }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}

/** Takes the role from every user who holds it and ends their sessions. */
export async function deleteRole(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/roles/{id}', { params: { path: { id } } });
}

/** Whether a role has this name already. */
export async function isRoleNameTaken(api: Api, name: string): Promise<boolean> {
  const answer = await api.GET('/api/v1/roles/name/{name}/exists', { params: { path: { name } } });
  return dataOf(answer) === true;
}
