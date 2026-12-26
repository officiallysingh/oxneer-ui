'use client';

import { useQuery } from '@tanstack/react-query';

import { useLocationScreen } from '../_context';
import { locationQueries } from '../_hooks/locationQueries';
import { isOffered } from '../_lib/location-actions';
import { countOf, type CityRow } from '../_lib/location-rows';
import { AreasOfCity } from './AreasOfCity';
import {
  AddUnderRowButton,
  DeleteRowButton,
  EditRowButton,
  RowToggle,
} from '../../_components/RowParts';

interface CityBranchProps {
  city: CityRow;
  /** Whether the row names the city's state: in the list of all cities, not under its state. */
  showsState?: boolean;
}

/** A city, which opens onto its areas. */
export function CityBranch({ city, showsState = false }: CityBranchProps) {
  const { actions, openRows, cityForm, areaForm, deleting } = useLocationScreen();
  const expanded = openRows.isOpen(city.id);
  const panelId = `areas-of-${city.id}`;
  // Read by the panel; here only for the count, once the row has been opened.
  const areas = useQuery({ ...locationQueries.areasOfCity(city.id), enabled: expanded });

  return (
    <li>
      <div className="flex items-center gap-1 py-1 pl-2 pr-2">
        <RowToggle expanded={expanded} onToggle={() => openRows.toggle(city.id)} panelId={panelId}>
          <span className="min-w-0 break-words text-sm font-medium text-foreground">
            {city.name}
          </span>
          {showsState && city.state && (
            <span className="text-xs text-muted-foreground">{city.state.name}</span>
          )}
          {areas.data && (
            <span className="text-xs tabular-nums text-muted-foreground">
              {countOf(areas.data.length, 'area', 'areas')}
            </span>
          )}
        </RowToggle>
        {isOffered(actions.ofCity, 'edit') && (
          <EditRowButton
            tip="Edit city"
            label={`Edit ${city.name}`}
            onClick={() => cityForm.open({ kind: 'saved', saved: city })}
          />
        )}
        {isOffered(actions.ofCity, 'addArea') && (
          <AddUnderRowButton
            tip="Add area"
            label={`Add an area to ${city.name}`}
            onClick={() => areaForm.open({ kind: 'new', city })}
          >
            Area
          </AddUnderRowButton>
        )}
        {isOffered(actions.ofCity, 'delete') && (
          <DeleteRowButton
            tip="Delete city"
            label={`Delete ${city.name}`}
            onClick={() => deleting.open({ kind: 'city', row: city })}
          />
        )}
      </div>
      {expanded && (
        <div id={panelId} className="border-t border-border bg-muted/20 pl-3 md:pl-7">
          <AreasOfCity city={city} />
        </div>
      )}
    </li>
  );
}
