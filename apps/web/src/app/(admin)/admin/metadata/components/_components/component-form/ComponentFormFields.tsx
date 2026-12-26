'use client';

import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Label } from '@oxneer/ui';
import { useController, type UseFormReturn } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';
import { FormSection } from '@/components/common/admin/FormSection';
import { SegmentedControl } from '@/components/common/admin/SegmentedControl';
import { TagInput } from '@/components/common/admin/TagInput';

import { DefinitionEditor } from '../../../_components/editor/DefinitionEditor';
import { DefinitionPreview } from '../../../_components/editor/DefinitionPreview';
import {
  COMPONENT_FIELD_IDS,
  DESCRIPTION_MAX,
  NAME_MAX,
  TAGS_MAX,
  type ComponentFormValues,
} from '../../_lib/component-form';

type FieldsView = 'build' | 'preview';

const FIELDS_VIEWS = [
  { value: 'build', label: 'Build' },
  { value: 'preview', label: 'Preview' },
] as const;

interface ComponentFormFieldsProps {
  form: UseFormReturn<ComponentFormValues>;
  /** Whether a value that differs from the saved one is marked. Off in the form that creates. */
  marksChange: boolean;
  disabled?: boolean;
}

/** The sections the form that creates a component and the form that changes one share. */
export function ComponentFormFields({ form, marksChange, disabled }: ComponentFormFieldsProps) {
  const { control } = form;
  const [view, setView] = useState<FieldsView>('build');
  const properties = useController({ control, name: 'properties' });

  return (
    <>
      <FormSection
        title="Details"
        description="A component is a set of fields kept to be put into catalogues and forms."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <ControlledFormField
            control={control}
            name="name"
            id={COMPONENT_FIELD_IDS.name}
            label="Name"
            required
            marksChange={marksChange}
            disabled={disabled}
            maxLength={NAME_MAX}
            placeholder="Dimensions"
            autoComplete="off"
          />
          <TagsField form={form} disabled={disabled} />
        </div>
        <ControlledTextareaField
          control={control}
          name="description"
          id={COMPONENT_FIELD_IDS.description}
          label="Description"
          optional
          marksChange={marksChange}
          disabled={disabled}
          maxLength={DESCRIPTION_MAX}
          rows={2}
          placeholder="Length, width and height of a packed item"
        />
      </FormSection>

      <FormSection
        title="Fields"
        description="A field is one value, a group of fields, or a list people add entries to."
      >
        <SegmentedControl
          label="Build the fields or try them"
          options={FIELDS_VIEWS}
          value={view}
          onChange={setView}
        />
        {view === 'build' ? (
          <DefinitionEditor
            path="properties"
            drafts={properties.field.value}
            onChange={properties.field.onChange}
            errors={form.formState.errors}
            disabled={disabled}
          />
        ) : (
          <DefinitionPreview drafts={properties.field.value} />
        )}
      </FormSection>
    </>
  );
}

interface TagsFieldProps {
  form: UseFormReturn<ComponentFormValues>;
  disabled?: boolean;
}

/** The words a component is found by. */
function TagsField({ form, disabled }: TagsFieldProps) {
  const { field, fieldState } = useController({ control: form.control, name: 'tags' });
  const problem = fieldState.error?.message;

  return (
    <div id={COMPONENT_FIELD_IDS.tags} className="space-y-1.5">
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
          Up to {TAGS_MAX}, each 2 to 10 letters or digits. The search finds a component by them.
        </p>
      )}
    </div>
  );
}
