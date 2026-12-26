'use client';

import { useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useController, useWatch, type Control } from 'react-hook-form';

import { ChangedDot } from '@/components/common/admin/ChangedDot';
import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import { CoordinatesMapField } from '@/components/common/admin/CoordinatesMapField';

import { useLocationScreen } from '../_context';
import { locationQueries } from '../_hooks/locationQueries';
import { useAreaForm } from '../_hooks/useAreaForm';
import { useStatesList } from '../_hooks/useStatesList';
import type { AreaFormValues, AreaTarget } from '../_lib/location-forms';
import { cityRowOf } from '../_lib/location-rows';
import { RecordFormBody, RecordFormDialog } from '../../_components/RecordFormDialog';
import { PlaceSelectField } from './PlaceSelectField';

/** Adds an area to a city, or changes one: its name, its PIN code, where it is, and the city it lies in. */
export function AreaFormDialog() {
  const { areaForm, openRows } = useLocationScreen();
  const { target } = areaForm;
  const saved = target?.kind === 'saved' ? target.saved : null;

  const done = (savedInCityId: string | null) => {
    // The city the area was saved in opens, so that the area shows.
    if (savedInCityId) openRows.open(savedInCityId);
    areaForm.close();
  };

  return (
    <RecordFormDialog
      open={areaForm.isOpen}
      title={saved ? `Edit ${saved.name}` : 'Add area'}
      description="A part of a city that an address names, with its PIN code."
      onClose={areaForm.close}
    >
      {target && <AreaForm key={areaForm.opening} target={target} onDone={done} />}
    </RecordFormDialog>
  );
}

interface AreaFormProps {
  target: AreaTarget;
  onDone: (savedInCityId: string | null) => void;
}

function AreaForm({ target, onDone }: AreaFormProps) {
  const { states } = useStatesList();
  const { form, submit, isSaving } = useAreaForm(target, onDone);
  const editing = target.kind === 'saved';
  const stateId = useWatch({ control: form.control, name: 'stateId' });
  const citiesRead = useQuery({
    ...locationQueries.citiesOfState(stateId),
    enabled: stateId !== '',
  });
  const cities = useMemo(
    () => (citiesRead.data ?? []).map((city) => cityRowOf(city)),
    [citiesRead.data],
  );

  return (
    <RecordFormBody
      onSubmit={submit}
      onCancel={() => onDone(null)}
      isSaving={isSaving}
      saveLabel={editing ? 'Save changes' : 'Add area'}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <PlaceSelectField
          control={form.control}
          name="stateId"
          id="area-state"
          label="State"
          options={states}
          placeholder="Pick a state"
          // The city picked lies in the state before.
          onPicked={() => form.setValue('cityId', '', { shouldDirty: true })}
        />
        <PlaceSelectField
          control={form.control}
          name="cityId"
          id="area-city"
          label="City"
          options={cities}
          placeholder={stateId === '' ? 'Pick a state first' : 'Pick a city'}
          disabled={stateId === '' || citiesRead.isPending}
          marksChange={editing}
        />
      </div>
      <ControlledFormField
        control={form.control}
        name="name"
        id="area-name"
        label="Name"
        required
        marksChange={editing}
        maxLength={100}
        placeholder="Aundh"
        autoComplete="off"
      />
      <ControlledFormField
        control={form.control}
        name="pinCode"
        id="area-pinCode"
        label="PIN code"
        required
        marksChange={editing}
        maxLength={7}
        inputMode="numeric"
        placeholder="411007"
        autoComplete="off"
        inputClassName="font-mono"
      />
      <CoordinatesField control={form.control} marksChange={editing} />
    </RecordFormBody>
  );
}

/** Where the area is on the map: searched, picked or typed. */
function CoordinatesField({
  control,
  marksChange,
}: {
  control: Control<AreaFormValues>;
  marksChange: boolean;
}) {
  const { field, fieldState } = useController({ control, name: 'coordinates' });
  const problem = fieldState.error?.message;

  return (
    <div id="area-coordinates-field" className="space-y-1.5">
      <p className="text-sm font-medium leading-none">
        Coordinates <span className="ml-1 font-normal text-muted-foreground">(optional)</span>
        {marksChange && fieldState.isDirty && <ChangedDot />}
      </p>
      <CoordinatesMapField value={field.value} onChange={field.onChange} mapHeight={200} />
      {problem && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {problem}
        </p>
      )}
    </div>
  );
}
