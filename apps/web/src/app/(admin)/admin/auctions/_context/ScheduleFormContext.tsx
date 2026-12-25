'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useFormState } from 'react-hook-form';

import type { AuctionSetup } from '../_hooks/useAuctionSetup';
import { useScheduleForm, type ScheduleForm } from '../_hooks/useScheduleForm';
import { useSelfSavingScreen } from '../_hooks/useSelfSavingScreen';

/** The place of the Schedule screen among the wizard's steps. */
const SCHEDULE_STEP = 3;

const ScheduleFormContext = createContext<ScheduleForm | null>(null);

/**
 * Holds the Schedule screen's form for as long as the wizard is open, so that what is typed
 * there stays while another screen is looked at, and tells the wizard how the screen is saved.
 */
export function ScheduleFormProvider({
  setup,
  children,
}: {
  setup: AuctionSetup;
  children: ReactNode;
}) {
  const schedule = useScheduleForm(setup);
  const { isDirty } = useFormState({ control: schedule.form.control });
  useSelfSavingScreen(SCHEDULE_STEP, schedule.save, isDirty);

  return <ScheduleFormContext value={schedule}>{children}</ScheduleFormContext>;
}

/** The Schedule screen's form, for the screen and its rows. */
export function useScheduleScreen(): ScheduleForm {
  const schedule = useContext(ScheduleFormContext);
  if (!schedule) {
    throw new Error('useScheduleScreen must be used inside ScheduleFormProvider');
  }
  return schedule;
}
