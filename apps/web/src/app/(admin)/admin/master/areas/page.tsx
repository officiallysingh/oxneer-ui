'use client';

import { LocationScreen } from '../_locations/_components/LocationScreen';
import { AreasScreen } from './_components/AreasScreen';

export default function AreasPage() {
  return (
    <LocationScreen>
      <AreasScreen />
    </LocationScreen>
  );
}
