'use client';

import { useAuctionSetup, useParticipationScreen } from '../../../_context';
import { participationRowId } from '../../../_hooks/useParticipationForm';
import { MOST_REMINDER_LEADS } from '../../../_lib/wizard/reminder-leads';
import { ReminderLeadsSection } from '../ui/ReminderLeadsSection';

/** How long before each step's deadline participants are reminded. */
export function ReminderLeads() {
  const setup = useAuctionSetup();
  const { form, values, change } = useParticipationScreen();

  return (
    <ReminderLeadsSection
      rowId={participationRowId('reminders')}
      hint={`Needed as soon as there is a step: each is due by the start at the latest. Up to ${MOST_REMINDER_LEADS}.`}
      description="How long before each step’s deadline participants are reminded."
      leads={values.reminderLeads}
      problem={form.formState.errors.reminderLeads?.message ?? null}
      frozen={setup.frozen}
      onChange={(reminderLeads) => change({ reminderLeads })}
    />
  );
}
