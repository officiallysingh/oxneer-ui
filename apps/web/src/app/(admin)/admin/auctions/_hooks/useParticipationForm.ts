'use client';

/**
 * The Participation screen's form and its save. While the phase holds nothing, one save sends it
 * whole: the minimum, the steps and the reminder leads. Once it is set, the minimum and the steps
 * are saved things changed on their own, and a save of the form changes the reminder leads.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { changePreAuctionRules, setPreAuctionRules } from '@oxneer/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  isParticipationSet,
  participationProblemsOf,
  participationRules,
  participationValuesOf,
  preAuctionRulesInputOf,
  reminderLeadsChangeOf,
  savedMinimumOf,
  type Minimum,
  type ParticipationField,
  type ParticipationValues,
} from '../_lib/wizard/participation';
import {
  savedStepsOf,
  stepKindLabel,
  type SavedStep,
  type StepDraft,
} from '../_lib/wizard/workflow-steps';
import { revealRow, showProblemsAtFields } from './formProblems';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** The rows of the screen, in its order: the first one with a problem is brought into view. */
const ROWS_IN_ORDER = ['minimum', 'steps', 'reminders'] as const;
export type ParticipationRow = (typeof ROWS_IN_ORDER)[number];

const ROW_OF_FIELD: Record<ParticipationField, ParticipationRow> = {
  minimum: 'minimum',
  minimumCount: 'minimum',
  minimumCheck: 'minimum',
  steps: 'steps',
  reminderLeads: 'reminders',
};

export const participationRowId = (row: ParticipationRow) => `participation-${row}`;

function revealFirstOf(fields: readonly string[]): void {
  const rows = fields.map((field) => ROW_OF_FIELD[field as ParticipationField]);
  const first = ROWS_IN_ORDER.find((row) => rows.includes(row));
  if (first) revealRow(participationRowId(first));
}

/** A step the first save just sent, as a line shows it until the auction is read again. */
const lineOfSent = (step: StepDraft): SavedStep => ({
  id: step.key,
  type: step.kind,
  kindLabel: stepKindLabel(step.kind),
  name: step.name.trim(),
  mandatory: step.mandatory,
  deadline: step.deadline,
  participantOnly: false,
  draft: null,
});

const NEW_STEP_IS_OPEN = 'Add or cancel the step that is open first.';
const SAVED_STEP_IS_OPEN = 'Save or cancel the step that is open first.';

export interface ParticipationForm {
  form: UseFormReturn<ParticipationValues>;
  /** The form as it stands. */
  values: ParticipationValues;
  /** Changes fields of the form; what was said at them is taken back. */
  change: (values: Partial<ParticipationValues>) => void;
  /** The phase is set: its minimum and its steps are saved things, a save changes the leads. */
  isSet: boolean;
  /** The saved steps are those the auction reads back, with their ids: they can be changed. */
  stepsAreRead: boolean;
  /** Told while a step is open in its editor: a save would pass over what the editor holds. */
  setStepIsOpen: (open: boolean) => void;
  /**
   * The minimum the auction has saved, or null where it has none. Its `id` is null while the one
   * the first save carried is not read back yet.
   */
  savedMinimum: (Minimum & { id: string | null }) | null;
  /** The steps before the auction that are saved, in the platform's order. */
  savedSteps: SavedStep[];
  /** Checks and saves the form. Answers whether everything it holds is saved now. */
  save: () => Promise<boolean>;
}

export function useParticipationForm(setup: AuctionSetup): ParticipationForm {
  const { auctionId, auction } = setup;
  const isRead = isParticipationSet(auction);
  // The first save sets the phase; the read that shows it comes a moment later. Until then this
  // is what that save carried.
  const [sentHere, setSentHere] = useState<ParticipationValues | null>(null);
  const isSet = isRead || sentHere !== null;

  const [filledWith] = useState(() => participationValuesOf(setup.filledFrom));
  // The leads the auction holds as this form knows them: a later save sends them when they differ.
  const savedLeads = useRef(filledWith.reminderLeads);
  const form = useForm<ParticipationValues>({
    resolver: zodResolver(participationRules({ isSet })) as Resolver<ParticipationValues>,
    defaultValues: filledWith,
  });
  const values = useWatch({ control: form.control }) as ParticipationValues;

  // Whether the phase is set follows the backend: it is once its first save is read back, and it
  // is no longer when its last policy is removed. Either way the form starts from what is saved.
  const wasRead = useRef(isRead);
  useEffect(() => {
    if (wasRead.current === isRead) return;
    wasRead.current = isRead;
    const held = participationValuesOf(auction);
    savedLeads.current = held.reminderLeads;
    form.reset(held);
    setSentHere(null);
  }, [isRead, auction, form]);

  function change(changed: Partial<ParticipationValues>): void {
    for (const [name, value] of Object.entries(changed)) {
      form.clearErrors(name as ParticipationField);
      form.setValue(name as ParticipationField, value, { shouldDirty: true });
    }
  }

  /** Sends what the form holds. Answers the form as it stands once that is saved. */
  async function send(toSend: ParticipationValues): Promise<ParticipationValues> {
    if (isSet) {
      const changed = reminderLeadsChangeOf(savedLeads.current, toSend.reminderLeads);
      if (changed) {
        await setup.save((ifMatch) => changePreAuctionRules(api, auctionId, changed, ifMatch));
      }
      return toSend;
    }
    const rules = preAuctionRulesInputOf(toSend);
    // Nothing asked for: participants join directly, and there is nothing to save.
    if (!rules) return toSend;
    // The first save takes no `If-Match`; its answer is the setup's next version all the same.
    await setup.save(() => setPreAuctionRules(api, auctionId, rules));
    setSentHere(toSend);
    // The steps are saved now: they are no drafts of the form any more.
    return { ...toSend, steps: [] };
  }

  function showRefusal(error: unknown, sent: ParticipationValues): void {
    // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
    if (isAnsweredBySetup(error)) return;
    const problems = participationProblemsOf(error, sent);
    if (problems.length === 0) return tellProblem(error);
    revealFirstOf(showProblemsAtFields(form, problems));
  }

  const stepIsOpen = useRef(false);
  const setStepIsOpen = useCallback(
    (open: boolean) => {
      stepIsOpen.current = open;
      if (!open) form.clearErrors('steps');
    },
    [form],
  );

  async function save(): Promise<boolean> {
    if (stepIsOpen.current) {
      form.setError('steps', { message: isSet ? SAVED_STEP_IS_OPEN : NEW_STEP_IS_OPEN });
      revealRow(participationRowId('steps'));
      return false;
    }
    // A set phase whose leads are as saved has nothing to check or send.
    if (isSet && !reminderLeadsChangeOf(savedLeads.current, form.getValues('reminderLeads'))) {
      form.reset(form.getValues());
      return true;
    }
    let isSaved = false;
    await form.handleSubmit(
      async (checked) => {
        try {
          const held = await send(checked);
          savedLeads.current = held.reminderLeads;
          form.reset(held);
          isSaved = true;
        } catch (error) {
          showRefusal(error, checked);
        }
      },
      (problems) => revealFirstOf(Object.keys(problems)),
    )();
    return isSaved;
  }

  const heldMinimum = savedMinimumOf(auction);
  const minimumJustSent =
    sentHere?.minimum === true
      ? { id: null, count: Number(sentHere.minimumCount), check: sentHere.minimumCheck }
      : null;

  return {
    form,
    values,
    change,
    isSet,
    // Once the phase is read, what the auction holds counts: a removed minimum is gone.
    savedMinimum: isRead ? heldMinimum : minimumJustSent,
    savedSteps: isRead
      ? savedStepsOf(auction, 'PRE_AUCTION')
      : (sentHere?.steps ?? []).map(lineOfSent),
    stepsAreRead: isRead,
    setStepIsOpen,
    save,
  };
}
