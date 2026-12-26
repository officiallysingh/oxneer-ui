import Link from 'next/link';
import type { Permission, Role } from '@oxneer/api';

import { roleEditHref } from '../_lib/permission-usage';

interface PermissionFactsProps {
  /** The permissions this one brings along. */
  implied: Pick<Permission, 'name' | 'label'>[];
  /** The roles that include it, or null for a viewer who is not shown roles. */
  roles: Role[] | null;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What is fixed about a permission: what it brings along, and the roles it is part of. */
export function PermissionFacts({ implied, roles }: PermissionFactsProps) {
  return (
    <>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {implied.length === 0
            ? 'Includes no other permission'
            : `Includes ${plural(implied.length, 'other permission')}`}
        </h3>
        {implied.length === 0 ? (
          <p className="text-[12.5px] text-muted-foreground">
            Whoever holds it gets this permission and nothing more.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border rounded-md border border-border">
              {implied.map((brought) => (
                <li key={brought.name} className="px-3 py-2.5">
                  <span className="block font-medium">{brought.label}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {brought.name}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[12.5px] text-muted-foreground">
              Whoever holds this permission holds these too. The platform decides that; it can’t be
              changed here.
            </p>
          </>
        )}
      </section>

      {roles && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">
            {roles.length === 0 ? 'Not in any role' : `Included in ${plural(roles.length, 'role')}`}
          </h3>
          {roles.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">
              Only usable by giving it to a user directly.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {roles.map((role) => (
                <li key={role.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2.5">
                  <span className="min-w-0 flex-1 font-medium">{role.label}</span>
                  <span className="text-[12.5px] text-muted-foreground">
                    {plural(role.permissions?.length ?? 0, 'permission')}
                  </span>
                  <Link
                    href={roleEditHref(role)}
                    className="text-[13px] font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Open role
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
