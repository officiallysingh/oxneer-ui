'use client';

import { useState, type FormEvent } from 'react';
import { updateRole, type Role, type Versioned } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { resourcesCovered, type PermissionGroups } from '@/lib/access/permission-matrix';
import { api } from '@/lib/api';

import { namingWhatIsTaken } from '../../_hooks/roleDuplicates';
import { roleQueries } from '../../_hooks/roleQueries';
import { SIGNS_OUT_HOLDERS } from '../../_lib/role-actions';
import {
  orderedErrors,
  permissionChanges,
  roleChange,
  roleRules,
  roleToFormValues,
} from '../../_lib/role-form';
import { PermissionsField } from './PermissionsField';
import { RoleDetailsFields } from './RoleDetailsFields';
import { RoleSheetBody, RoleSheetFooter, RoleSheetHeader } from './RoleFormFrame';

interface RoleEditFormProps {
  id: string;
  /** The role as the sheet read it. The form is filled from it once. */
  opened: Versioned<Role>;
  /** Every role there is; this one must differ from each of the others. */
  roles: readonly Role[];
  groups: PermissionGroups;
  totalPermissions: number;
}

/** The form that changes a role. It sends only what was changed, with the version it holds. */
export function RoleEditForm({ id, opened, roles, groups, totalPermissions }: RoleEditFormProps) {
  const queryClient = useQueryClient();
  const others = roles.filter((role) => role.id !== id);
  const edit = useVersionedEdit({
    opened,
    latest: roleQueries.detail(id),
    toValues: roleToFormValues,
    schema: roleRules(others),
    save: async (values, changed, ifMatch) => {
      const change = roleChange(values, changed);
      try {
        return await updateRole(api, id, change, ifMatch);
      } catch (refusal) {
        throw await namingWhatIsTaken(refusal, change, queryClient, id);
      }
    },
    invalidates: roleQueries.all,
    saved: 'Role saved',
  });
  const [confirmsSignOut, setConfirmsSignOut] = useState(false);

  const { form } = edit;
  const { errors, isSubmitted, defaultValues } = form.formState;
  const chosen = useWatch({ control: form.control, name: 'permissions' });
  // The form's default values are the saved ones: the hook resets the form to what it holds.
  const saved = (defaultValues?.permissions ?? []) as string[];
  const { added, removed } = permissionChanges(saved, chosen);
  const changesPermissions = added.length > 0 || removed.length > 0;

  // Other permissions sign out everyone who holds the role, so that change is confirmed first.
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // A form with something wrong is submitted as it is: that shows what is wrong, and saves nothing.
    if (!changesPermissions || !(await form.trigger())) return edit.submit();
    setConfirmsSignOut(true);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <RoleSheetHeader
        title={`Edit ${opened.data.label}`}
        description="Changes apply to every user with this role."
      />

      <RoleSheetBody>
        {edit.changedElsewhere && !edit.conflict && (
          <ChangedElsewhereNotice
            what="role"
            onReload={edit.reload}
            onReloadKeepingMine={edit.isDirty ? edit.reloadKeepingTyped : undefined}
          />
        )}
        <FormErrorSummary
          errors={isSubmitted ? orderedErrors(errors) : []}
          action="to save your changes"
        />
        <RoleDetailsFields control={form.control} mode="edit" />
        <div className="border-t border-border" />
        <PermissionsField
          control={form.control}
          groups={groups}
          total={totalPermissions}
          saved={saved}
        />
      </RoleSheetBody>

      <RoleSheetFooter
        status={
          <ChangeSummary
            isDirty={edit.isDirty}
            added={added.length}
            removed={removed.length}
            changedResources={resourcesCovered([...added, ...removed], groups)}
          />
        }
      >
        <Button
          type="button"
          variant="ghost"
          onClick={edit.discard}
          disabled={edit.isSaving || !edit.isDirty}
        >
          Discard
        </Button>
        <SaveButton saving={edit.isSaving} label="Save changes" disabled={!edit.isDirty} />
      </RoleSheetFooter>

      <ConfirmDialog
        open={confirmsSignOut}
        tone="default"
        title={`Change the permissions of ${opened.data.label}?`}
        description={SIGNS_OUT_HOLDERS}
        confirmLabel="Save changes"
        onCancel={() => setConfirmsSignOut(false)}
        onConfirm={() => {
          setConfirmsSignOut(false);
          void edit.submit();
        }}
      />
      <ConflictDialog
        open={edit.conflict}
        what="role"
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
    </form>
  );
}

interface ChangeSummaryProps {
  isDirty: boolean;
  added: number;
  removed: number;
  changedResources: string[];
}

/** What is not saved yet: the permissions added and removed, or that the details differ. */
function ChangeSummary({ isDirty, added, removed, changedResources }: ChangeSummaryProps) {
  if (!isDirty) return <>No unsaved changes</>;
  if (added === 0 && removed === 0) return <>Unsaved changes to the details</>;
  return (
    <span className="flex flex-wrap gap-x-2.5 gap-y-0.5">
      {added > 0 && <span className="font-semibold text-success">+{added} added</span>}
      {removed > 0 && <span className="font-semibold text-destructive">−{removed} removed</span>}
      {changedResources.length > 0 && (
        <span className="truncate">{changedResources.join(', ')}</span>
      )}
    </span>
  );
}
