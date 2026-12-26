'use client';

import { Building2 } from 'lucide-react';

import { CityBranch } from '../../_locations/_components/CityBranch';
import { LocationPageScreen } from '../../_locations/_components/LocationPageScreen';
import { useLocationScreen } from '../../_locations/_context';
import { useCitiesPage } from '../../_locations/_hooks/useLocationPage';

/** All cities of every state, each opening onto its areas. */
export function CitiesScreen() {
  const list = useCitiesPage();
  const { actions, cityForm } = useLocationScreen();

  return (
    <LocationPageScreen
      title="Cities"
      description="The cities of every state, each with its areas"
      noun="cities"
      icon={Building2}
      list={list}
      searchPlaceholder="Search cities by name"
      searchLooksAt="the name of a city, each word of it"
      add={
        actions.mayAdd
          ? { label: 'Add city', onClick: () => cityForm.open({ kind: 'new', state: null }) }
          : null
      }
      renderRow={(city) => <CityBranch key={city.id} city={city} showsState />}
    />
  );
}
