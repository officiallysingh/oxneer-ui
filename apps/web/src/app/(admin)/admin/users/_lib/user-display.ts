import type { User } from '@oxneer/api';

export type UserStatus = 'active' | 'disabled' | 'locked' | 'account-expired' | 'password-expired';

export type StatusFlags = Pick<
  User,
  'enabled' | 'accountNonLocked' | 'accountNonExpired' | 'credentialsNonExpired'
>;

/**
 * One headline status per user: the first failing check wins, in this order —
 * Disabled, Locked, Account expired, Password expired. Otherwise Active.
 */
export function getUserStatus(user: StatusFlags): UserStatus {
  if (!user.enabled) return 'disabled';
  if (!user.accountNonLocked) return 'locked';
  if (!user.accountNonExpired) return 'account-expired';
  if (!user.credentialsNonExpired) return 'password-expired';
  return 'active';
}

export function fullName(user: Pick<User, 'firstName' | 'lastName' | 'username'>) {
  return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || '—';
}

export function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
