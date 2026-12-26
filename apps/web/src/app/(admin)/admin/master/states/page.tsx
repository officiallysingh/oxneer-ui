'use client';

import { LocationScreen } from '../_locations/_components/LocationScreen';
import { StatesScreen } from './_components/StatesScreen';

export default function StatesPage() {
  return (
    <LocationScreen>
      <StatesScreen />
    </LocationScreen>
  );
}
