import { listUsers, type User } from '@oxneer/api';

import { api } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { fullName, getUserStatus } from './user-display';
import { toUserQuery, type UsersFilters } from './users-filters';

/** The most users one export holds. */
export const EXPORT_LIMIT = 5000;
/** The users read by one call. The backend gives at most 2000 a page, whatever is asked. */
const EXPORT_PAGE_SIZE = 100;

const HEADER = [
  'Username',
  'Name',
  'Email',
  'Email verified',
  'Mobile',
  'Mobile verified',
  'Status',
  'Roles',
  'Permissions',
];

/** Every user matching the filters, page after page, up to EXPORT_LIMIT. */
async function readUsers(filters: UsersFilters): Promise<User[]> {
  const users: User[] = [];
  for (let page = 0; users.length < EXPORT_LIMIT; page++) {
    const answer = await listUsers(api, {
      ...toUserQuery(filters),
      // A fixed order, so that no user is read twice or left out between two pages.
      sort: ['username,asc'],
      page,
      size: EXPORT_PAGE_SIZE,
    });
    users.push(...answer.content);
    if (!answer.page.hasNext) break;
  }
  return users.slice(0, EXPORT_LIMIT);
}

/** Downloads the users matching the filters as CSV; resolves to the number of rows. */
export async function exportUsersCsv(filters: UsersFilters): Promise<number> {
  const users = await readUsers(filters);
  const rows = users.map((u) => [
    u.username,
    fullName(u),
    u.emailId,
    u.emailIdVerified,
    u.mobileNo,
    u.mobileNo ? u.mobileNoVerified : '',
    getUserStatus(u),
    (u.roles ?? []).map((r) => r.label).join('; '),
    (u.permissions ?? []).map((p) => p.label).join('; '),
  ]);
  downloadCsv(`users-${new Date().toISOString().slice(0, 10)}.csv`, HEADER, rows);
  return users.length;
}
