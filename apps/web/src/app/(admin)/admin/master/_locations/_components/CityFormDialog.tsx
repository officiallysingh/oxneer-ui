'use client';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';

import { useLocationScreen } from '../_context';
import { useCityForm } from '../_hooks/useCityForm';
import { useStatesList } from '../_hooks/useStatesList';
import type { CityTarget } from '../_lib/location-forms';
import { RecordFormBody, RecordFormDialog } from '../../_components/RecordFormDialog';
import { PlaceSelectField } from './PlaceSelectField';

/** Adds a city to a state, or changes one: its name, and the state it lies in. */
export function CityFormDialog() {
  const { cityForm, openRows } = useLocationScreen();
  const { target } = cityForm;
  const saved = target?.kind === 'saved' ? target.saved : null;

  const done = (savedInStateId: string | null) => {
    // The state the city was saved in opens, so that the city shows.
    if (savedInStateId) openRows.open(savedInStateId);
    cityForm.close();
  };

  return (
    <RecordFormDialog
      open={cityForm.isOpen}
      title={saved ? `Edit ${saved.name}` : 'Add city'}
      description={
        saved
          ? 'Its areas stay with it, also when it moves to another state.'
          : 'Its areas are added to it afterwards.'
      }
      onClose={cityForm.close}
    >
      {target && <CityForm key={cityForm.opening} target={target} onDone={done} />}
    </RecordFormDialog>
  );
}

interface CityFormProps {
  target: CityTarget;
  onDone: (savedInStateId: string | null) => void;
}

function CityForm({ target, onDone }: CityFormProps) {
  const { states } = useStatesList();
  const { form, submit, isSaving } = useCityForm(target, onDone);
  const editing = target.kind === 'saved';

  return (
    <RecordFormBody
      onSubmit={submit}
      onCancel={() => onDone(null)}
      isSaving={isSaving}
      saveLabel={editing ? 'Save changes' : 'Add city'}
    >
      <PlaceSelectField
        control={form.control}
        name="stateId"
        id="city-state"
        label="State"
        options={states}
        placeholder="Pick a state"
        marksChange={editing}
        hint={editing ? 'Pick another state to move the city there.' : undefined}
      />
      <ControlledFormField
        control={form.control}
        name="name"
        id="city-name"
        label="Name"
        required
        marksChange={editing}
        maxLength={100}
        placeholder="Pune"
        autoComplete="off"
      />
    </RecordFormBody>
  );
}
