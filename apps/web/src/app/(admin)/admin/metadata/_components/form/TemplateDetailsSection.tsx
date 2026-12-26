'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import { Label } from '@oxneer/ui';
import { useController, type Control } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';
import { FormSection } from '@/components/common/admin/FormSection';
import { TagInput } from '@/components/common/admin/TagInput';

import {
  DESCRIPTION_MAX,
  NAME_MAX,
  TAGS_MAX,
  TEMPLATE_FIELD_IDS,
  type TemplateDetailsValues,
} from '../../_lib/template-form';

interface TemplateDetailsSectionProps<Values extends TemplateDetailsValues> {
  control: Control<Values>;
  /** What such a template is, beside the section's title. */
  about: string;
  /** What the templates are called, for the hint of the tags: "component". */
  one: string;
  /** Whether a value that differs from the saved one is marked. Off in a form that creates. */
  marksChange: boolean;
  /** A catalogue or a form has a description; a component may have none. */
  descriptionRequired?: boolean;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  disabled?: boolean;
  /** What follows the fields inside the section: the buttons of a section that saves itself. */
  children?: ReactNode;
}

/** Name, tags and description: the details every template has. */
export function TemplateDetailsSection<Values extends TemplateDetailsValues>({
  control,
  about,
  one,
  marksChange,
  descriptionRequired = false,
  namePlaceholder,
  descriptionPlaceholder,
  disabled,
  children,
}: TemplateDetailsSectionProps<Values>) {
  // The section knows its three fields by name, whatever else the form holds.
  const details = control as unknown as Control<TemplateDetailsValues>;

  return (
    <FormSection title="Details" description={about}>
      <div className="grid gap-4 md:grid-cols-2">
        <ControlledFormField
          control={details}
          name="name"
          id={TEMPLATE_FIELD_IDS.name}
          label="Name"
          required
          marksChange={marksChange}
          disabled={disabled}
          maxLength={NAME_MAX}
          placeholder={namePlaceholder}
          autoComplete="off"
        />
        <TagsField control={details} one={one} disabled={disabled} />
      </div>
      <ControlledTextareaField
        control={details}
        name="description"
        id={TEMPLATE_FIELD_IDS.description}
        label="Description"
        required={descriptionRequired}
        optional={!descriptionRequired}
        marksChange={marksChange}
        disabled={disabled}
        maxLength={DESCRIPTION_MAX}
        rows={2}
        placeholder={descriptionPlaceholder}
      />
      {children}
    </FormSection>
  );
}

interface TagsFieldProps {
  control: Control<TemplateDetailsValues>;
  one: string;
  disabled?: boolean;
}

/** The words a template is found by. */
function TagsField({ control, one, disabled }: TagsFieldProps) {
  const { field, fieldState } = useController({ control, name: 'tags' });
  const problem = fieldState.error?.message;

  return (
    <div id={TEMPLATE_FIELD_IDS.tags} className="space-y-1.5">
      <Label className={problem ? 'text-destructive' : undefined}>
        Tags <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">Tags</legend>
        <TagInput value={field.value} onChange={field.onChange} max={TAGS_MAX} />
      </fieldset>
      {problem ? (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {problem}
        </p>
      ) : (
        <p className="text-[13px] text-muted-foreground">
          Up to {TAGS_MAX}, each 2 to 10 letters or digits. The search finds a {one} by them.
        </p>
      )}
    </div>
  );
}
