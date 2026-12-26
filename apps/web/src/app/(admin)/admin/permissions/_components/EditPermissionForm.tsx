'use client';

import type { Permission, Role } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';
import { SaveButton } from '@/components/common/admin/SaveButton';

import { usePermissionEdit } from '../_hooks/usePermissionEdit';
import { FIELD_LABELS, fieldId, type PermissionFormField } from '../_lib/permission-form';
import { PermissionFacts } from './PermissionFacts';
import { PermissionNameField } from './PermissionNameField';
import { PermissionSheetFrame } from './PermissionSheetFrame';

interface EditPermissionFormProps {
  permission: Permission;
  implied: Pick<Permission, 'name' | 'label'>[];
  /** The roles that include it, or null for a viewer who is not shown roles. */
  roles: Role[] | null;
  onSaved: () => void;
}

/** Changes a permission's label and description. Its name is shown, fixed. */
export function EditPermissionForm({
  permission,
  implied,
  roles,
  onSaved,
}: EditPermissionFormProps) {
  const edit = usePermissionEdit({ permission, onSaved });
  const { form } = edit;
  const { dirtyFields, isDirty } = form.formState;
  const changed = (Object.keys(FIELD_LABELS) as PermissionFormField[]).filter(
    (field) => dirtyFields[field],
  );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void edit.submit();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <PermissionSheetFrame
        title={`Edit ${permission.label}`}
        description="The label and the description show wherever this permission appears."
        footer={
          <>
            <span className="flex min-w-0 basis-full items-center gap-1.5 text-[13px] sm:flex-[1_1_160px]">
              {changed.length > 0 ? (
                <>
                  <ChangedDot className="" />
                  {changed.map((field) => FIELD_LABELS[field]).join(', ')} changed
                </>
              ) : (
                <span className="text-muted-foreground">No unsaved changes</span>
              )}
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={edit.discard}
                disabled={edit.isSaving || !isDirty}
              >
                Discard
              </Button>
              <SaveButton saving={edit.isSaving} label="Save changes" disabled={!isDirty} />
            </div>
          </>
        }
      >
        <PermissionNameField permission={permission} />
        <ControlledFormField
          control={form.control}
          name="label"
          id={fieldId('label')}
          label={FIELD_LABELS.label}
          required
          maxLength={255}
        />
        <ControlledTextareaField
          control={form.control}
          name="description"
          id={fieldId('description')}
          label={FIELD_LABELS.description}
          required
          maxLength={255}
        />
        <PermissionFacts implied={implied} roles={roles} />
      </PermissionSheetFrame>
    </form>
  );
}
