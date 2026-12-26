'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { FieldValues } from 'react-hook-form';

import { useRecordForm, type RecordFormOptions } from '../../_hooks/useRecordForm';
import { readLocationsAgain } from './locationQueries';

/** The form of a state, a city or an area: after a save everything about locations is read again. */
export function useLocationForm<Values extends FieldValues>(
  options: Omit<RecordFormOptions<Values>, 'readAgain'>,
) {
  const queryClient = useQueryClient();
  return useRecordForm<Values>({
    ...options,
    readAgain: () => void readLocationsAgain(queryClient),
  });
}
