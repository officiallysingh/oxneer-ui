import { listUsers, type User } from '@oxneer/api';

import { api } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { fullName, getUserStatus, plural } from './user-display';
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

/** What an export held, beside how many users the filters match. */
export interface UsersExport {
  exported: number;
  /** The backend's count of the users the filters match: more than `exported` when it was cut off. */
  matching: number;
}

/** The users matching the filters, page after page, up to EXPORT_LIMIT, and how many match. */
async function readUsers(filters: UsersFilters): Promise<{ users: User[]; matching: number }> {
  const users: User[] = [];
  let matching = 0;
  for (let page = 0; users.length < EXPORT_LIMIT; page++) {
    const answer = await listUsers(api, {
      ...toUserQuery(filters),
      // A fixed order, so that no user is read twice or left out between two pages.
      sort: ['username,asc'],
      page,
      size: EXPORT_PAGE_SIZE,
    });
    users.push(...answer.content);
    matching = answer.page.totalRecords;
    if (!answer.page.hasNext) break;
  }
  const exported = users.slice(0, EXPORT_LIMIT);
  return { users: exported, matching: Math.max(matching, exported.length) };
}

/** Downloads the users matching the filters as CSV; resolves to what the file holds. */
export async function exportUsersCsv(filters: UsersFilters): Promise<UsersExport> {
  const { users, matching } = await readUsers(filters);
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
  return { exported: users.length, matching };
}

const count = new Intl.NumberFormat('en-IN');

/** Whether the file holds fewer users than the filters match. */
export function wasCutOff({ exported, matching }: UsersExport): boolean {
  return exported < matching;
}

/** What the person is told after an export, with what to do when it was cut off. */
export function exportMessage(result: UsersExport): string {
  if (!wasCutOff(result)) return `Exported ${plural(result.exported, 'user')}`;
  return (
    `Exported the first ${count.format(result.exported)} of ${count.format(result.matching)} users. ` +
    'Search or filter the list to export the others.'
  );
}
