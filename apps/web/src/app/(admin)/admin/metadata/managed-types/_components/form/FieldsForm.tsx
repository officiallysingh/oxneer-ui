'use client';

import { useWatch } from 'react-hook-form';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { FormField } from '@/components/common/admin/FormField';

import { TemplateFieldsSection } from '../../../_components/form/TemplateFieldsSection';
import { fieldsErrorItems } from '../../../_lib/template-form';
import type { ManagedTypeEdit } from '../../_hooks/useManagedTypeEdit';
import type { KindWords } from '../../_lib/kinds';
import { NOTE_MAX } from '../../_lib/managed-type-form';
import { savedSentence, saveRule } from '../../_lib/revisions';

/** The id of the form, for the save button that sits in the page's bar under it. */
export const FIELDS_FORM_ID = 'managed-type-fields';

interface FieldsFormProps {
  edit: ManagedTypeEdit;
  words: KindWords;
}

/**
 * The fields of a type, saved on their own. The backend decides whether a save changes the
 * latest revision or makes the next one; the form says the rule before, and what happened after.
 */
export function FieldsForm({ edit, words }: FieldsFormProps) {
  const { fields, type } = edit;
  const { errors, isSubmitted } = fields.form.formState;
  const properties = useWatch({ control: fields.form.control, name: 'properties' });
  const busy = fields.isSaving || edit.details.isSaving;

  return (
    <form
      id={FIELDS_FORM_ID}
      noValidate
      onSubmit={(event) => void fields.submit(event)}
      className="space-y-4"
    >
      <FormErrorSummary
        errors={isSubmitted ? fieldsErrorItems(errors, properties) : []}
        action="to save the fields"
      />
      <TemplateFieldsSection control={fields.form.control} disabled={busy}>
        <div className="space-y-3 border-t border-border pt-4">
          <FormField
            id="managed-type-note"
            label="What changed?"
            optional
            value={edit.note}
            onChange={edit.setNote}
            disabled={busy}
            maxLength={NOTE_MAX}
            placeholder="Warranty added"
            autoComplete="off"
            hint="Kept with the revision this save writes, and shown in the list of revisions."
          />
          <p className="text-[13px] text-muted-foreground">
            {saveRule(type.latestRevision, words)}
          </p>
          {edit.written && !fields.isDirty && (
            <p role="status" className="text-[13px] font-medium text-success">
              {savedSentence(edit.written, words)}
            </p>
          )}
        </div>
      </TemplateFieldsSection>
    </form>
  );
}
