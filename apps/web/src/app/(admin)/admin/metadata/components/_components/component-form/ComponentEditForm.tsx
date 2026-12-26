'use client';

import { updateComponent, type Component, type Versioned } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';
import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';

import { componentQueries } from '../../_hooks/componentQueries';
import { namingWhatIsTaken } from '../../_hooks/componentRefusals';
import {
  componentChangeOf,
  componentErrorItems,
  componentRules,
  componentValuesOf,
} from '../../_lib/component-form';
import { ComponentFormFields } from './ComponentFormFields';

interface ComponentEditFormProps {
  id: string;
  /** The component as the page read it. The form is filled from it once. */
  opened: Versioned<Component>;
}

/** The form that changes a component. It sends only what was changed, with the version it holds. */
export function ComponentEditForm({ id, opened }: ComponentEditFormProps) {
  const edit = useVersionedEdit({
    opened,
    latest: componentQueries.detail(id),
    toValues: componentValuesOf,
    schema: componentRules,
    save: async (values, changed, ifMatch) => {
      const change = componentChangeOf(values, changed);
      try {
        return await updateComponent(api, id, change, ifMatch);
      } catch (refusal) {
        throw await namingWhatIsTaken(refusal, change, undefined, id);
      }
    },
    invalidates: componentQueries.all,
    saved: 'Component saved',
  });
  const { form } = edit;
  const { errors, isSubmitted } = form.formState;
  const properties = useWatch({ control: form.control, name: 'properties' });

  return (
    <form noValidate onSubmit={(event) => void edit.submit(event)} className="space-y-6">
      {edit.changedElsewhere && !edit.conflict && (
        <ChangedElsewhereNotice
          what="component"
          onReload={edit.reload}
          onReloadKeepingMine={edit.isDirty ? edit.reloadKeepingTyped : undefined}
        />
      )}
      <FormErrorSummary
        errors={isSubmitted ? componentErrorItems(errors, properties) : []}
        action="to save your changes"
      />
      <ComponentFormFields form={form} marksChange disabled={edit.isSaving} />
      <StickyActionBar status={edit.isDirty ? 'Unsaved changes' : 'No unsaved changes'}>
        <Button
          type="button"
          variant="ghost"
          onClick={edit.discard}
          disabled={edit.isSaving || !edit.isDirty}
        >
          Discard
        </Button>
        <SaveButton saving={edit.isSaving} label="Save changes" disabled={!edit.isDirty} />
      </StickyActionBar>
      <ConflictDialog
        open={edit.conflict}
        what="component"
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
    </form>
  );
}
