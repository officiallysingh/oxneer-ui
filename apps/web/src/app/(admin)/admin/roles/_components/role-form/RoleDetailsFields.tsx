'use client';

import type { ReactNode } from 'react';
import { AlertCircle, Check, Loader2, Lock } from 'lucide-react';
import { Label, Textarea, cn } from '@oxneer/ui';
import { useController, type Control } from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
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
  const description = useController({ control, name: 'description' });
  const editing = mode === 'edit';

  const descriptionProblem = description.fieldState.error?.message;
  const descriptionChanged = editing && description.fieldState.isDirty;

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

      <div id={`${fieldId('description')}-field`} className="scroll-mt-24 space-y-1.5">
        <Label
          htmlFor={fieldId('description')}
          className={cn(descriptionProblem && 'text-destructive')}
        >
          Description
          <span className="ml-0.5 text-destructive">*</span>
          {descriptionChanged && <ChangedDot />}
        </Label>
        <Textarea
          id={fieldId('description')}
          ref={(element) => description.field.ref(element)}
          rows={2}
          value={description.field.value}
          onChange={description.field.onChange}
          onBlur={description.field.onBlur}
          maxLength={255}
          placeholder="What this role is for, e.g. runs day-to-day auctions"
          aria-invalid={!!descriptionProblem || undefined}
          aria-describedby={descriptionProblem ? `${fieldId('description')}-error` : undefined}
          className={cn(
            'resize-y',
            descriptionProblem && 'border-destructive focus-visible:ring-destructive',
            !descriptionProblem && descriptionChanged && 'border-primary',
          )}
        />
        {descriptionProblem && (
          <p
            id={`${fieldId('description')}-error`}
            className="flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {descriptionProblem}
          </p>
        )}
      </div>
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
