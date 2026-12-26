'use client';

import { LocationScreen } from '../_locations/_components/LocationScreen';
import { CitiesScreen } from './_components/CitiesScreen';

export default function CitiesPage() {
  return (
    <LocationScreen>
      <CitiesScreen />
    </LocationScreen>
  );
}
