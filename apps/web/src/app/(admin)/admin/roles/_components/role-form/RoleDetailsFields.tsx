'use client';

import type { ReactNode } from 'react';
import { Check, Loader2, Lock } from 'lucide-react';
import { useController, type Control } from 'react-hook-form';

import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';
import { FormField } from '@/components/common/admin/FormField';
import type { NameAvailability } from '@/hooks/admin';

import { fieldId, type RoleFormValues } from '../../_lib/role-form';

interface RoleDetailsFieldsProps {
  control: Control<RoleFormValues>;
  /** `create`: the name is chosen, and nothing is marked as changed. `edit`: the name is fixed. */
  mode: 'create' | 'edit';
  /** On a new role: the label and the name as typed, since the name follows the label. */
  onLabelTyped?: (label: string) => void;
  onNameTyped?: (name: string) => void;
  nameAvailability?: NameAvailability;
  /** Under the name: a link to the role that has it. */
  nameHelp?: ReactNode;
}

const NAME_HINT = {
  create:
    'Generated from the label. Letters, dots, hyphens and underscores, used by the system. It can’t be changed later.',
  edit: 'Used by the system. It can’t be changed.',
};

/** The label, the name and the description of a role. */
export function RoleDetailsFields({
  control,
  mode,
  onLabelTyped,
  onNameTyped,
  nameAvailability = 'idle',
  nameHelp,
}: RoleDetailsFieldsProps) {
  const label = useController({ control, name: 'label' });
  const name = useController({ control, name: 'name' });
  const editing = mode === 'edit';

  return (
    <>
      <FormField
        id={fieldId('label')}
        label="Label"
        required
        value={label.field.value}
        onChange={onLabelTyped ?? label.field.onChange}
        onBlur={label.field.onBlur}
        inputRef={label.field.ref}
        error={label.fieldState.error?.message}
        changed={editing && label.fieldState.isDirty}
        hint="Shown to admins when assigning roles."
        placeholder="Auction Manager"
        maxLength={255}
      />

      <FormField
        id={fieldId('name')}
        label="Name"
        required={!editing}
        value={name.field.value}
        onChange={editing ? undefined : (onNameTyped ?? name.field.onChange)}
        onBlur={name.field.onBlur}
        inputRef={name.field.ref}
        readOnly={editing}
        error={name.fieldState.error?.message}
        suffix={
          editing ? (
            <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          ) : (
            <NameAvailabilityMark availability={nameAvailability} />
          )
        }
        inputClassName="font-mono text-[13.5px]"
        placeholder="auction.manager"
        hint={NAME_HINT[mode]}
        maxLength={255}
      >
        {nameHelp}
      </FormField>

      <ControlledTextareaField
        control={control}
        name="description"
        id={fieldId('description')}
        label="Description"
        required
        marksChange={editing}
        maxLength={255}
        placeholder="What this role is for, e.g. runs day-to-day auctions"
      />
    </>
  );
}

function NameAvailabilityMark({ availability }: { availability: NameAvailability }) {
  if (availability === 'checking') {
    return (
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        Checking
      </span>
    );
  }
  if (availability === 'available') {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-success">
        <Check className="h-3.5 w-3.5" aria-hidden />
        Available
      </span>
    );
  }
  return null;
}
