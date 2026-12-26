'use client';

import { useLocationScreen } from '../_context';
import { isOffered } from '../_lib/location-actions';
import { placeOf, type AreaRow } from '../_lib/location-rows';
import { DeleteRowButton, EditRowButton } from '../../_components/RowParts';

interface AreaLineProps {
  area: AreaRow;
  /** Whether the line says where the area lies: in the list of all areas, not under its city. */
  showsPlace?: boolean;
}

/** An area: its name, its PIN code, and what may be done to it. */
export function AreaLine({ area, showsPlace = false }: AreaLineProps) {
  const { actions, areaForm, deleting } = useLocationScreen();

  return (
    <li className="flex min-h-11 items-center gap-1 py-0.5 pl-4 pr-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5">
        <span className="min-w-0 break-words text-sm text-foreground">{area.name}</span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{area.pinCode}</span>
        {showsPlace && (
          <span className="min-w-0 break-words text-xs text-muted-foreground">
            {placeOf(area.city)}
          </span>
        )}
      </div>
      {isOffered(actions.ofArea, 'edit') && (
        <EditRowButton
          tip="Edit area"
          label={`Edit ${area.name}`}
          onClick={() => areaForm.open({ kind: 'saved', saved: area })}
        />
      )}
      {isOffered(actions.ofArea, 'delete') && (
        <DeleteRowButton
          tip="Delete area"
          label={`Delete ${area.name}`}
          onClick={() => deleting.open({ kind: 'area', row: area })}
        />
      )}
    </li>
  );
}
