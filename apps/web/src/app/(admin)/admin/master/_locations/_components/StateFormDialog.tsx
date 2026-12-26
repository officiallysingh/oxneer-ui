'use client';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { ControlledToggleField } from '@/components/common/admin/ControlledToggleField';

import { useLocationScreen } from '../_context';
import { useStateForm } from '../_hooks/useStateForm';
import { useStatesList } from '../_hooks/useStatesList';
import type { StateTarget } from '../_lib/location-forms';
import { RecordFormBody, RecordFormDialog } from '../../_components/RecordFormDialog';

/** Adds a state, or changes one. */
export function StateFormDialog() {
  const { stateForm } = useLocationScreen();
  const { target } = stateForm;
  const saved = target?.kind === 'saved' ? target.saved : null;

  return (
    <RecordFormDialog
      open={stateForm.isOpen}
      title={saved ? `Edit ${saved.name}` : 'Add state'}
      description={
        saved
          ? 'Its cities and their areas stay with it.'
          : 'A state or a union territory. Its cities are added to it afterwards.'
      }
      onClose={stateForm.close}
    >
      {target && <StateForm key={stateForm.opening} target={target} onDone={stateForm.close} />}
    </RecordFormDialog>
  );
}

function StateForm({ target, onDone }: { target: StateTarget; onDone: () => void }) {
  const { states } = useStatesList();
  const { form, submit, isSaving } = useStateForm(target, states, onDone);
  const editing = target.kind === 'saved';

  return (
    <RecordFormBody
      onSubmit={submit}
      onCancel={onDone}
      isSaving={isSaving}
      saveLabel={editing ? 'Save changes' : 'Add state'}
    >
      <ControlledFormField
        control={form.control}
        name="code"
        id="state-code"
        label="Code"
        required
        marksChange={editing}
        maxLength={2}
        placeholder="MH"
        autoComplete="off"
        inputClassName="font-mono uppercase"
        hint="Two letters that no other state has."
      />
      <ControlledFormField
        control={form.control}
        name="name"
        id="state-name"
        label="Name"
        required
        marksChange={editing}
        maxLength={100}
        placeholder="Maharashtra"
        autoComplete="off"
      />
      <ControlledToggleField
        control={form.control}
        name="isUT"
        label="Union territory"
        description="Governed by the union, as Delhi and Chandigarh are."
        marksChange={editing}
      />
    </RecordFormBody>
  );
}
