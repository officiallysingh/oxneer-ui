'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import { Input } from '@oxneer/ui';
import { useController, type Control } from 'react-hook-form';

import type { PermissionGroups } from '@/lib/access/permission-matrix';

import { fieldId, type RoleFormValues } from '../../_lib/role-form';
import { PermissionMatrix } from '../PermissionMatrix';

interface PermissionsFieldProps {
  control: Control<RoleFormValues>;
  groups: PermissionGroups;
  /** How many permissions there are to choose from. */
  total: number;
  /** The saved choice of a role that is changed; what differs from it is marked. */
  saved?: readonly string[];
  /** Beside the heading: "Start from a role…" on a new role. */
  action?: ReactNode;
}

const FIELD_ID = `${fieldId('permissions')}-field`;
const ERROR_ID = `${fieldId('permissions')}-error`;

/** The permissions of a role: a count, a filter and the matrix. At least one must be chosen. */
export function PermissionsField({ control, groups, total, saved, action }: PermissionsFieldProps) {
  const { field, fieldState } = useController({ control, name: 'permissions' });
  const [filter, setFilter] = useState('');
  const chosen = useMemo(() => new Set(field.value), [field.value]);
  const savedIds = useMemo(() => (saved ? new Set(saved) : undefined), [saved]);
  const problem = fieldState.error?.message;

  const setPermissions = (ids: string[], on: boolean) => {
    const next = new Set(chosen);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    // In a fixed order, so that the same choice is the same value.
    field.onChange([...next].sort());
  };

  return (
    <section
      id={FIELD_ID}
      aria-labelledby="role-permissions-heading"
      aria-describedby={problem ? ERROR_ID : undefined}
      className="scroll-mt-24 space-y-4"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex-[1_1_200px]">
          <h3 id="role-permissions-heading" className="text-base font-semibold text-foreground">
            Permissions
            <span className="ml-0.5 text-destructive">*</span>
          </h3>
          <p className="text-[13px] text-muted-foreground">
            <b className="tabular-nums text-foreground">{field.value.length}</b> of {total} selected
          </p>
        </div>
        {action}
      </div>

      {problem && (
        <p
          id={ERROR_ID}
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {problem}
        </p>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          // The cursor goes here when the choice is what is wrong with the form.
          ref={(element) => field.ref(element)}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter, e.g. banks"
          aria-label="Filter permissions"
          className="h-9 pl-9"
        />
      </div>

      <PermissionMatrix
        groups={groups}
        selected={chosen}
        onSet={setPermissions}
        original={savedIds}
        query={filter}
      />
      <p className="text-[12.5px] text-muted-foreground">
        Grouped by resource from the permission names. Anything that doesn’t fit appears under
        “Other”.
      </p>
    </section>
  );
}
