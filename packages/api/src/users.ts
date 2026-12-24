/** Users, as an administrator manages them. */
import type { Api } from './client';
import type { Schemas, operations } from './types';
import { dataOf, versioned, written, type Versioned, type Written } from './versioned';
import type { Page } from './wire';

/** A user with roles and permissions, as the list and the read by id answer. */
export type User = Schemas['UserDetailVM'];
export type UserCreation = Schemas['UserCreationRQ'];
/** A partial change: only what is sent is changed. An empty one is a 400. */
export type UserChange = Schemas['UserUpdationRQ'];
/** The list's filters, page and sort, as query parameters. */
export type UserQuery = NonNullable<operations['get-all-users']['parameters']['query']>;
/** One of username, email and mobile number to ask about. */
export type UserAvailabilityQuery = Schemas['UserAvailabilityRQ'];

/** The only properties the list sorts by; any other is a 400 `invalid-sort-property`. */
export const USER_SORT_PROPERTIES = ['username', 'emailId', 'firstName', 'lastName'] as const;
export type UserSortProperty = (typeof USER_SORT_PROPERTIES)[number];

/** An optional part of a user. Every read here asks for the roles and permissions given to them. */
type UserPart = NonNullable<
  NonNullable<operations['get-user-by-id']['parameters']['header']>['x-expand']
>[number];
const ACCESS: UserPart[] = ['roles', 'permissions'];

export async function listUsers(api: Api, query: UserQuery = {}): Promise<Page<User>> {
  const answer = await api.GET('/api/v1/users', {
    params: { query, header: { 'x-expand': ACCESS } },
  });
  return dataOf(answer);
}

export async function getUser(api: Api, id: string): Promise<Versioned<User>> {
  const answer = await api.GET('/api/v1/users/{id}', {
    params: { path: { id }, header: { 'x-expand': ACCESS } },
  });
  return versioned(answer);
}

/** The new user gets a mailed password, and must verify the email before the first sign-in. */
export async function createUser(api: Api, user: UserCreation): Promise<Written> {
  return written(await api.POST('/api/v1/users', { body: user }));
}

/** `ifMatch` is the `etag` the form was filled from; a newer record answers 409 `resource-changed`. */
export async function updateUser(
  api: Api,
  id: string,
  change: UserChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/users/{id}', {
    params: { path: { id }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}

/** Marks the user deleted for good: no sign-in, no restore, and the username is never free again. */
export async function deleteUser(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/users/{id}', { params: { path: { id } } });
}

/** Mails the user a new password, to be changed at the next sign-in. */
export async function resetUserPassword(api: Api, id: string): Promise<void> {
  await api.POST('/api/v1/users/{id}/password-reset', { params: { path: { id } } });
}

/** Whether a username, an email or a mobile number is free for a new account. */
export async function isUserAvailable(api: Api, query: UserAvailabilityQuery): Promise<boolean> {
  const answer = await api.POST('/api/v1/users/availability', { body: query });
  return dataOf(answer).available === true;
}
