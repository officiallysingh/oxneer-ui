'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import Tip from '@/components/common/admin/Tip';

import { useLocationScreen } from '../_context';
import { locationQueries } from '../_hooks/locationQueries';
import { isOffered } from '../_lib/location-actions';
import { cityRowOf, countOf, type StateRow } from '../_lib/location-rows';
import { CityBranch } from './CityBranch';
import {
  AddUnderRowButton,
  BranchNote,
  BranchProblem,
  BranchSkeleton,
  DeleteRowButton,
  EditRowButton,
  RowToggle,
} from '../../_components/RowParts';

/** A state, which opens onto its cities. */
export function StateBranch({ state }: { state: StateRow }) {
  const { actions, openRows, stateForm, cityForm, deleting } = useLocationScreen();
  const expanded = openRows.isOpen(state.id);
  const panelId = `cities-of-${state.id}`;
  // Read by the panel; here only for the count, once the row has been opened.
  const cities = useQuery({ ...locationQueries.citiesOfState(state.id), enabled: expanded });

  return (
    <li>
      <div className="flex items-center gap-1 px-2 py-1">
        <RowToggle expanded={expanded} onToggle={() => openRows.toggle(state.id)} panelId={panelId}>
          <span className="min-w-0 break-words text-sm font-medium text-foreground">
            {state.name}
          </span>
          <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted-foreground">
            {state.code}
          </span>
          {state.isUnionTerritory && (
            <Tip label="Union territory">
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium leading-none text-primary">
                UT<span className="sr-only">, a union territory</span>
              </span>
            </Tip>
          )}
          {cities.data && (
            <span className="text-xs tabular-nums text-muted-foreground">
              {countOf(cities.data.length, 'city', 'cities')}
            </span>
          )}
        </RowToggle>
        {isOffered(actions.ofState, 'edit') && (
          <EditRowButton
            tip="Edit state"
            label={`Edit ${state.name}`}
            onClick={() => stateForm.open({ kind: 'saved', saved: state })}
          />
        )}
        {isOffered(actions.ofState, 'addCity') && (
          <AddUnderRowButton
            tip="Add city"
            label={`Add a city to ${state.name}`}
            onClick={() => cityForm.open({ kind: 'new', state })}
          >
            City
          </AddUnderRowButton>
        )}
        {isOffered(actions.ofState, 'delete') && (
          <DeleteRowButton
            tip="Delete state"
            label={`Delete ${state.name}`}
            onClick={() => deleting.open({ kind: 'state', row: state })}
          />
        )}
      </div>
      {expanded && (
        <div id={panelId} className="border-t border-border bg-muted/20 pl-3 md:pl-7">
          <CitiesOfState state={state} />
        </div>
      )}
    </li>
  );
}

/** The cities of a state, under its row. */
function CitiesOfState({ state }: { state: StateRow }) {
  const read = useQuery(locationQueries.citiesOfState(state.id));
  const cities = useMemo(
    () => (read.data ?? []).map((city) => cityRowOf(city, state)),
    [read.data, state],
  );

  if (read.isPending) return <BranchSkeleton what={`the cities of ${state.name}`} />;
  if (read.error && !read.data) {
    return <BranchProblem what="cities" onRetry={() => void read.refetch()} />;
  }
  if (cities.length === 0) return <BranchNote>No cities yet.</BranchNote>;

  return (
    <ul className="divide-y divide-border">
      {cities.map((city) => (
        <CityBranch key={city.id} city={city} />
      ))}
    </ul>
  );
}
