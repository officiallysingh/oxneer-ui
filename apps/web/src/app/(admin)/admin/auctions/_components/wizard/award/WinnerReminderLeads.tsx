'use client';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { MOST_REMINDER_LEADS } from '../../../_lib/wizard/reminder-leads';
import { ReminderLeadsSection } from '../ui/ReminderLeadsSection';

/** How long before each step's deadline the winner is reminded. */
export function WinnerReminderLeads() {
  const setup = useAuctionSetup();
  const { form, values, change } = useAwardScreen();

  return (
    <ReminderLeadsSection
      rowId={awardRowId('reminders')}
      hint={`Needed as soon as a step has a deadline. Up to ${MOST_REMINDER_LEADS}.`}
      description="How long before each step’s deadline the winner is reminded."
      leads={values.reminderLeads}
      problem={form.formState.errors.reminderLeads?.message ?? null}
      frozen={setup.frozen}
      onChange={(reminderLeads) => change({ reminderLeads })}
    />
  );
}
