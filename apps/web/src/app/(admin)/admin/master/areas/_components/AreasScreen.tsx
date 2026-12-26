'use client';

import { MapPinned } from 'lucide-react';

import { AreaLine } from '../../_locations/_components/AreaLine';
import { LocationPageScreen } from '../../_locations/_components/LocationPageScreen';
import { useLocationScreen } from '../../_locations/_context';
import { useAreasPage } from '../../_locations/_hooks/useLocationPage';

/** All areas of every city. The areas of one city are under that city, on Cities and on States. */
export function AreasScreen() {
  const list = useAreasPage();
  const { actions, areaForm } = useLocationScreen();

  return (
    <LocationPageScreen
      title="Areas"
      description="The areas of every city, with their PIN codes"
      noun="areas"
      icon={MapPinned}
      list={list}
      searchPlaceholder="Search areas by name or PIN code"
      searchLooksAt="the name and the PIN code of an area, each word of it"
      add={
        actions.mayAdd
          ? { label: 'Add area', onClick: () => areaForm.open({ kind: 'new', city: null }) }
          : null
      }
      renderRow={(area) => <AreaLine key={area.id} area={area} showsPlace />}
    />
  );
}
