import type { User } from '@oxneer/api';

export interface HealthCheck {
  label: string;
  value: string;
  ok: boolean;
}

const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

/**
 * Sign-in checks for the "Account health" panel, worded like the list badge and the
 * Edit user switches.
 */
export function accountHealthChecks(u: User): HealthCheck[] {
  const checks: HealthCheck[] = [
    { label: 'Enabled', value: yesNo(u.enabled), ok: u.enabled },
    { label: 'Locked', value: yesNo(!u.accountNonLocked), ok: u.accountNonLocked },
    { label: 'Account expired', value: yesNo(!u.accountNonExpired), ok: u.accountNonExpired },
    {
      label: 'Password expired',
      value: yesNo(!u.credentialsNonExpired),
      ok: u.credentialsNonExpired,
    },
  ];
  checks.push({
    label: 'Prompt password change',
    value: u.promptChangePassword ? 'On' : 'Off',
    ok: !u.promptChangePassword,
  });
  return checks;
}
