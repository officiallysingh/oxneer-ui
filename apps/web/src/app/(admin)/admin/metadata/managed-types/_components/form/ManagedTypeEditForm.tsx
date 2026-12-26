'use client';

import { useState } from 'react';
import type { ManagedTypeDetails, Versioned } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormSection } from '@/components/common/admin/FormSection';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';

import { useManagedTypeEdit } from '../../_hooks/useManagedTypeEdit';
import { KINDS } from '../../_lib/kinds';
import { RevisionSheet } from '../revisions/RevisionSheet';
import { RevisionsList } from '../revisions/RevisionsList';
import { DetailsForm } from './DetailsForm';
import { FIELDS_FORM_ID, FieldsForm } from './FieldsForm';

interface ManagedTypeEditFormProps {
  id: string;
  /** The type as the page read it. The forms are filled from it once. */
  opened: Versioned<ManagedTypeDetails>;
}

/**
 * The page that changes a catalogue or a form: its details, its fields and its revisions. The
 * details and the fields are saved each on their own, with the one version the type has.
 */
export function ManagedTypeEditForm({ id, opened }: ManagedTypeEditFormProps) {
  const edit = useManagedTypeEdit(id, opened);
  const [viewedRevision, setViewedRevision] = useState<number | null>(null);
  const { type, details, fields } = edit;
  const words = KINDS[type.type];

  return (
    <div className="space-y-6">
      {edit.changedElsewhere && !edit.conflict && (
        <ChangedElsewhereNotice
          what={words.one}
          onReload={edit.reload}
          onReloadKeepingMine={edit.hasTyped ? edit.reloadKeepingTyped : undefined}
        />
      )}

      <DetailsForm edit={details} words={words} waits={fields.isSaving} />
      <FieldsForm edit={edit} words={words} />

      <FormSection
        title="Revisions"
        description={`${capitalised(words.takenBy)} is shown by the fields of the revision it was saved with.`}
      >
        <RevisionsList typeId={id} latest={type.latestRevision} onShow={setViewedRevision} />
      </FormSection>

      <StickyActionBar
        status={
          fields.isDirty ? 'Unsaved changes to the fields' : 'No unsaved changes to the fields'
        }
      >
        <Button
          type="button"
          variant="ghost"
          onClick={fields.discard}
          disabled={fields.isSaving || !fields.isDirty}
        >
          Discard
        </Button>
        <SaveButton
          form={FIELDS_FORM_ID}
          saving={fields.isSaving}
          label="Save fields"
          disabled={details.isSaving || !fields.isDirty}
        />
      </StickyActionBar>

      <RevisionSheet
        typeId={id}
        typeName={type.name}
        words={words}
        revision={viewedRevision}
        onClose={() => setViewedRevision(null)}
      />
      <ConflictDialog
        open={edit.conflict}
        what={words.one}
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
    </div>
  );
}

function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}
