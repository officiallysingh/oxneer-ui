'use client';

/**
 * The Schedule screen's form and its save. The first save sets the schedule, with the soft close
 * of an open auction; every later one is a reschedule of what changed.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { reschedule, setSchedule } from '@oxneer/api';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  isScheduled,
  rescheduleInputOf,
  savedSoftCloseOf,
  scheduleInputOf,
  scheduleProblemsOf,
  scheduleRules,
  scheduleValuesOf,
  softCloseOf,
  softCloseOfferOf,
  zoneOfAuction,
  type ScheduleField,
  type ScheduleValues,
  type SoftClose,
  type SoftCloseOffer,
} from '../_lib/wizard/schedule';
import { revealRow, showProblemsAtFields } from './formProblems';
import { refillKeepingTyped, useRefillOnReload } from './formRefill';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** The rows of the screen, in its order: the first one with a problem is brought into view. */
const ROWS_IN_ORDER = ['start', 'end', 'softClose'] as const;
export type ScheduleRow = (typeof ROWS_IN_ORDER)[number];

const ROW_OF_FIELD: Record<ScheduleField, ScheduleRow> = {
  startTime: 'start',
  endMode: 'end',
  duration: 'end',
  endTime: 'end',
  softClose: 'softClose',
  softCloseReference: 'softClose',
  softCloseMinutes: 'softClose',
  softCloseLimit: 'softClose',
};

export const scheduleRowId = (row: ScheduleRow) => `schedule-${row}`;

function revealFirstOf(fields: readonly string[]): void {
  const rows = fields.map((field) => ROW_OF_FIELD[field as ScheduleField]);
  const first = ROWS_IN_ORDER.find((row) => rows.includes(row));
  if (first) revealRow(scheduleRowId(first));
}

export interface ScheduleForm {
  form: UseFormReturn<ScheduleValues>;
  /** The form as it stands. */
  values: ScheduleValues;
  /** Changes fields of the form; what was said at them is taken back. */
  change: (values: Partial<ScheduleValues>) => void;
  /** The schedule is set: a save is a reschedule, and the soft close is a policy of its own. */
  isSet: boolean;
  /** The auction's zone: the form's times are on its clock. */
  zone: string;
  /** Whether a soft close can be set with the first save. */
  softCloseOffer: SoftCloseOffer;
  /**
   * The soft close the auction has saved, or null where it has none. Its `id` is null while the
   * one the first save carried is not read back yet.
   */
  savedSoftClose: (SoftClose & { id: string | null }) | null;
  /** Checks and saves the form. Answers whether everything it holds is saved now. */
  save: () => Promise<boolean>;
}

export function useScheduleForm(setup: AuctionSetup): ScheduleForm {
  const { auctionId, auction } = setup;
  const zone = zoneOfAuction(auction);
  const isRead = isScheduled(auction);
  // The first save sets the schedule; the read that shows it comes a moment later. Until then
  // this is the soft close that save carried (`undefined`: nothing was set here).
  const [softCloseSetHere, setSoftCloseSetHere] = useState<SoftClose | null | undefined>();
  const isSet = isRead || softCloseSetHere !== undefined;
  const softCloseOffer = softCloseOfferOf(auction);
  // An auction can hold a soft close before it is scheduled: the policy calls take one.
  const heldSoftClose = savedSoftCloseOf(auction);
  const takesSoftClose = !isSet && softCloseOffer === 'offered' && !heldSoftClose;
  const softCloseJustSet = softCloseSetHere ? { ...softCloseSetHere, id: null } : null;

  const [filledWith] = useState(() => scheduleValuesOf(setup.filledFrom));
  // What the auction holds as this form knows it: a reschedule sends what changed since.
  const saved = useRef(filledWith);
  const form = useForm<ScheduleValues>({
    resolver: zodResolver(scheduleRules({ zone, takesSoftClose })) as Resolver<ScheduleValues>,
    defaultValues: filledWith,
  });
  const values = useWatch({ control: form.control }) as ScheduleValues;

  // The form's times are on the auction's clock. When Basics gives the auction another zone, a
  // saved schedule is shown on the new clock; times that are only typed stay as they were typed.
  const filledInZone = useRef(zone);
  useEffect(() => {
    if (filledInZone.current === zone) return;
    filledInZone.current = zone;
    if (!isScheduled(auction)) return;
    const onNewClock = scheduleValuesOf(auction);
    saved.current = onNewClock;
    form.reset(onNewClock);
  }, [zone, auction, form]);

  useRefillOnReload(setup.filledFrom, (read) => {
    const held = scheduleValuesOf(read);
    refillKeepingTyped(form, held);
    saved.current = held;
  });

  function change(changed: Partial<ScheduleValues>): void {
    for (const [name, value] of Object.entries(changed)) {
      form.clearErrors(name as ScheduleField);
      form.setValue(name as ScheduleField, value, { shouldDirty: true });
    }
  }

  async function send(toSend: ScheduleValues): Promise<void> {
    if (!isSet) {
      const schedule = scheduleInputOf(toSend, zone, takesSoftClose);
      await setup.save((ifMatch) => setSchedule(api, auctionId, schedule, ifMatch));
      setSoftCloseSetHere(takesSoftClose ? softCloseOf(toSend) : null);
      return;
    }
    const changed = rescheduleInputOf(saved.current, toSend, zone);
    if (changed) await setup.save((ifMatch) => reschedule(api, auctionId, changed, ifMatch));
  }

  function showRefusal(error: unknown, sent: ScheduleValues): void {
    // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
    if (isAnsweredBySetup(error)) return;
    const problems = scheduleProblemsOf(error, sent.endMode);
    if (problems.length === 0) return tellProblem(error);
    revealFirstOf(showProblemsAtFields(form, problems));
  }

  async function save(): Promise<boolean> {
    // A set schedule left as it is has nothing to check or send, even where its start has passed.
    if (isSet && !rescheduleInputOf(saved.current, form.getValues(), zone)) {
      form.reset(form.getValues());
      return true;
    }
    let isSaved = false;
    await form.handleSubmit(
      async (checked) => {
        try {
          await send(checked);
          saved.current = checked;
          form.reset(checked);
          isSaved = true;
        } catch (error) {
          showRefusal(error, checked);
        }
      },
      (problems) => revealFirstOf(Object.keys(problems)),
    )();
    return isSaved;
  }

  return {
    form,
    values,
    change,
    isSet,
    zone,
    softCloseOffer,
    // Once the schedule is read, what the auction holds counts: a removed soft close is gone.
    savedSoftClose: isRead ? heldSoftClose : (heldSoftClose ?? softCloseJustSet),
    save,
  };
}
