'use client';

import type { Role } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@oxneer/ui';
import { ChevronDown } from 'lucide-react';
import { useWatch } from 'react-hook-form';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { TextAction } from '@/components/common/admin/TextAction';
import { resourcesCovered, type PermissionGroups } from '@/lib/access/permission-matrix';

import { useRoleCreation } from '../../_hooks/useRoleCreation';
import { orderedErrors, plural, roleToFormValues, type RoleFormValues } from '../../_lib/role-form';
import { PermissionsField } from './PermissionsField';
import { RoleDetailsFields } from './RoleDetailsFields';
import { RoleSheetBody, RoleSheetFooter, RoleSheetHeader } from './RoleFormFrame';

interface RoleCreateFormProps {
  /** What the form starts with: a copy of another role, or a label from the search. */
  initial?: Partial<RoleFormValues>;
  roles: readonly Role[];
  groups: PermissionGroups;
  totalPermissions: number;
  onCreated: () => void;
  onCancel: () => void;
  /** Opens the role that has the name typed. */
  onOpenRole: (role: Role) => void;
}

/** The form that creates a role. */
export function RoleCreateForm({
  initial,
  roles,
  groups,
  totalPermissions,
  onCreated,
  onCancel,
  onOpenRole,
}: RoleCreateFormProps) {
  const creation = useRoleCreation({ initial, roles, onCreated });
  const { form } = creation;
  const { errors, isSubmitted } = form.formState;
  const typedName = useWatch({ control: form.control, name: 'name' });
  const chosen = useWatch({ control: form.control, name: 'permissions' });

  const roleWithTheName =
    creation.nameAvailability === 'taken'
      ? roles.find((role) => role.name === typedName.trim())
      : undefined;
  const startFrom = (role: Role) =>
    form.setValue('permissions', roleToFormValues(role).permissions, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void creation.submit();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <RoleSheetHeader
        title="New role"
        description="Group the permissions a job needs, then assign the role to users."
      />

      <RoleSheetBody>
        <FormErrorSummary
          errors={isSubmitted ? orderedErrors(errors) : []}
          action="to create this role"
        />
        <RoleDetailsFields
          control={form.control}
          mode="create"
          onLabelTyped={creation.typeLabel}
          onNameTyped={creation.typeName}
          nameAvailability={creation.nameAvailability}
          nameHelp={
            roleWithTheName && (
              <p className="text-[13px] text-muted-foreground">
                “{roleWithTheName.label}” has this name.{' '}
                <TextAction onClick={() => onOpenRole(roleWithTheName)}>Open it</TextAction>
              </p>
            )
          }
        />
        <div className="border-t border-border" />
        <PermissionsField
          control={form.control}
          groups={groups}
          total={totalPermissions}
          action={roles.length > 0 && <StartFromRole roles={roles} onChoose={startFrom} />}
        />
      </RoleSheetBody>

      <RoleSheetFooter
        status={
          chosen.length > 0
            ? `${plural(chosen.length, 'permission')} across ${plural(resourcesCovered(chosen, groups).length, 'resource')}`
            : 'No permissions selected yet'
        }
      >
        <Button type="button" variant="ghost" onClick={onCancel} disabled={creation.isCreating}>
          Cancel
        </Button>
        <SaveButton saving={creation.isCreating} label="Create role" savingLabel="Creating…" />
      </RoleSheetFooter>
    </form>
  );
}

/** Takes over the permissions of a role there is, as a start. */
function StartFromRole({
  roles,
  onChoose,
}: {
  roles: readonly Role[];
  onChoose: (role: Role) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          Start from a role
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 w-60 overflow-y-auto">
        <DropdownMenuLabel>Take the permissions of</DropdownMenuLabel>
        {roles.map((role) => (
          <DropdownMenuItem key={role.id} onSelect={() => onChoose(role)}>
            {role.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
