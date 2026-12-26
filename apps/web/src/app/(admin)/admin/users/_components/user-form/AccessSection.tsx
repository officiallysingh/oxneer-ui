'use client';

import { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Label } from '@oxneer/ui';
import { useController, type UseFormReturn } from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { FormSection } from '@/components/common/admin/FormSection';
import { MultiSelect } from '@/components/common/admin/MultiSelect';
import type { CheckListOption } from '@/components/common/admin/SearchableCheckList';

import {
  DIRECT_SOURCE,
  effectivePermissions,
  redundantDirectPermissions,
} from '../../_lib/effective-permissions';
import { useAccessCatalog } from '../../_hooks/useAccessCatalog';
import { fieldId, FIELD_LABELS, type UserFormValues } from '../../_lib/user-form';

/** Section id used by "Manage access" links (`/edit#access`). */
export const ACCESS_SECTION_ID = 'access';

interface AccessSectionProps {
  form: UseFormReturn<UserFormValues>;
  /** Whether a choice that differs from the saved one is marked. Off in a form that creates. */
  marksChange?: boolean;
}

/**
 * The user's roles and permissions. Shown only to a viewer who may give them: the backend
 * refuses a request that carries either from anyone else.
 */
export function AccessSection({ form, marksChange = true }: AccessSectionProps) {
  const { control } = form;
  const catalog = useAccessCatalog();
  const roles = useController({ control, name: 'roles' });
  const permissions = useController({ control, name: 'permissions' });

  const effective = useMemo(
    () =>
      effectivePermissions(
        roles.field.value,
        permissions.field.value,
        catalog.roles,
        catalog.permissions,
      ),
    [roles.field.value, permissions.field.value, catalog.roles, catalog.permissions],
  );
  const redundant = redundantDirectPermissions(effective);

  return (
    <FormSection
      id={ACCESS_SECTION_ID}
      title="Access"
      description="Roles bundle permissions. Add individual permissions only for exceptions."
    >
      {catalog.error && <ErrorAlert message={catalog.error} />}
      <PickerField
        field="roles"
        picked={roles}
        marksChange={marksChange}
        options={catalog.roleOptions}
        placeholder="Add role…"
        noun="roles"
      />
      <PickerField
        field="permissions"
        picked={permissions}
        marksChange={marksChange}
        options={catalog.permissionOptions}
        placeholder="Add permission…"
        noun="permissions"
        hint={
          redundant.length > 0
            ? `${redundant.map((p) => `“${p.label}”`).join(', ')} ${redundant.length === 1 ? 'is' : 'are'} also granted by a selected role, so you can remove ${redundant.length === 1 ? 'it' : 'them'} here.`
            : undefined
        }
      />

      {effective.length > 0 && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-info/35 bg-info/[0.06] px-4 py-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-info" aria-hidden />
            This user will be able to use {effective.length}{' '}
            {effective.length === 1 ? 'permission' : 'permissions'}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {effective.map((p) => (
              <li
                key={p.id}
                className="inline-flex h-[22px] items-center gap-1 rounded-full border border-border px-2.5 text-xs font-medium"
              >
                {p.label}
                <span className="font-normal text-muted-foreground">
                  · {p.sources.map((s) => (s === DIRECT_SOURCE ? 'direct' : s)).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </FormSection>
  );
}

type PickedIds = ReturnType<typeof useController<UserFormValues, 'roles' | 'permissions'>>;

interface PickerFieldProps {
  field: 'roles' | 'permissions';
  picked: PickedIds;
  marksChange: boolean;
  options: CheckListOption[];
  placeholder: string;
  noun: string;
  hint?: string;
}

function PickerField({
  field,
  picked,
  marksChange,
  options,
  placeholder,
  noun,
  hint,
}: PickerFieldProps) {
  const id = fieldId(field);
  const changed = marksChange && picked.fieldState.isDirty;
  const error = picked.fieldState.error?.message;

  return (
    <div id={`${id}-field`} className="space-y-1.5 scroll-mt-24">
      <Label id={`${id}-label`} className={error ? 'text-destructive' : undefined}>
        {FIELD_LABELS[field]}
        <span className="ml-1 font-normal text-muted-foreground">(optional)</span>
        {changed && <ChangedDot />}
      </Label>
      <MultiSelect
        id={id}
        ariaLabelledBy={`${id}-label`}
        options={options}
        value={picked.field.value}
        // The ids are kept in one order, so that the same choice is the same value.
        onChange={(ids) => picked.field.onChange([...ids].sort())}
        changed={changed}
        error={!!error}
        placeholder={placeholder}
        searchPlaceholder={`Search ${noun}...`}
        emptyMessage={`No ${noun} found`}
      />
      {error && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {error}
        </p>
      )}
      {hint && <p className="text-[12.5px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
