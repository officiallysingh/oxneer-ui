'use client';

import type { VersionedEdit } from '@/hooks/useVersionedEdit';
import { Button } from '@oxneer/ui';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';

import { TemplateDetailsSection } from '../../../_components/form/TemplateDetailsSection';
import { detailsErrorItems, type TemplateDetailsValues } from '../../../_lib/template-form';
import type { KindWords } from '../../_lib/kinds';
import { DETAILS_PLACEHOLDERS } from './placeholders';

interface DetailsFormProps {
  edit: VersionedEdit<TemplateDetailsValues>;
  words: KindWords;
  /** The other part of the page saves: this one waits for the version it leaves. */
  waits: boolean;
}

/** Name, description and tags of a type, saved on their own: they make no revision. */
export function DetailsForm({ edit, words, waits }: DetailsFormProps) {
  const { errors, isSubmitted } = edit.form.formState;
  const busy = edit.isSaving || waits;

  return (
    <form noValidate onSubmit={(event) => void edit.submit(event)} className="space-y-4">
      <FormErrorSummary
        errors={isSubmitted ? detailsErrorItems(errors) : []}
        action="to save the details"
      />
      <TemplateDetailsSection
        control={edit.form.control}
        about={`Saved on their own: a change here makes no revision of the ${words.one}.`}
        one={words.one}
        marksChange
        descriptionRequired
        namePlaceholder={DETAILS_PLACEHOLDERS[words.kind].name}
        descriptionPlaceholder={DETAILS_PLACEHOLDERS[words.kind].description}
        disabled={busy}
      >
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <span className="mr-auto text-[13px] text-muted-foreground">
            {edit.isDirty ? 'Unsaved changes to the details' : 'No unsaved changes to the details'}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={edit.discard}
            disabled={busy || !edit.isDirty}
          >
            Discard
          </Button>
          <SaveButton
            saving={edit.isSaving}
            label="Save details"
            disabled={waits || !edit.isDirty}
          />
        </div>
      </TemplateDetailsSection>
    </form>
  );
}
