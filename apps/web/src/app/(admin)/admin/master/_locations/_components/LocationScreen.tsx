'use client';

import type { ReactNode } from 'react';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { LocationScreenProvider, useLocationScreen } from '../_context';
import { useLocationDeletion } from '../_hooks/useLocationDeletion';
import { deleteWarning } from '../_lib/location-actions';
import { AreaFormDialog } from './AreaFormDialog';
import { CityFormDialog } from './CityFormDialog';
import { StateFormDialog } from './StateFormDialog';

/**
 * A screen of states, of cities or of areas: its rows share what is open, and every one of the
 * three can add, change and delete on the levels it shows.
 */
export function LocationScreen({ children }: { children: ReactNode }) {
  return (
    <LocationScreenProvider>
      {children}
      <StateFormDialog />
      <CityFormDialog />
      <AreaFormDialog />
      <DeleteConfirmation />
    </LocationScreenProvider>
  );
}

function DeleteConfirmation() {
  const { deleting } = useLocationScreen();
  const deleteLocation = useLocationDeletion();
  const { target } = deleting;

  const confirm = () => {
    if (target) void deleteLocation(target);
    deleting.close();
  };

  return (
    <ConfirmDialog
      open={deleting.isOpen}
      title={target ? `Delete ${target.row.name}?` : undefined}
      description={target ? deleteWarning(target) : undefined}
      confirmLabel="Delete"
      onConfirm={confirm}
      onCancel={deleting.close}
    />
  );
}
