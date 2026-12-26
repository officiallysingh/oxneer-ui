'use client';

import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledTagsField } from '@/components/common/admin/ControlledTagsField';
import { ControlledTextareaField } from '@/components/common/admin/ControlledTextareaField';
import { FormSection } from '@/components/common/admin/FormSection';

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
        <ControlledTagsField
          control={details}
          name="tags"
          id={TEMPLATE_FIELD_IDS.tags}
          max={TAGS_MAX}
          hint={`Up to ${TAGS_MAX}, each 2 to 10 letters or digits. The search finds a ${one} by them.`}
          disabled={disabled}
        />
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
