/** What the signed-in user may do, read from the permissions of the session. */
import type { SessionInfo } from '@oxneer/api';

/** Passes every check of the backend. */
const SUPERADMIN = 'platform.superadmin';

export function isSuperadmin(user: SessionInfo | null): boolean {
  return user?.permissions?.includes(SUPERADMIN) ?? false;
}
