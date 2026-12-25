'use client';

/**
 * The Award screen's form and its save. While the phase holds nothing, one save sends it whole:
 * how a tie is broken, the award confirmation, the winner's steps, the reminder leads and what
 * a missed deadline does. Once it is set, the policies and the steps are saved things changed on
 * their own, and a save of the form changes the leads and the answer to a missed deadline.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { changePostAuctionRules, setPostAuctionRules } from '@oxneer/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  awardProblemsOf,
  awardRules,
  awardSettingsChangeOf,
  awardValuesOf,
  canOffersTie,
  hasMandatoryStep,
  isAwardSet,
  postAuctionRulesInputOf,
  savedConfirmationOf,
  savedMissedDeadlineActionOf,
  savedTieBreakingOf,
  type AwardField,
  type AwardSettings,
  type AwardValues,
  type Confirmation,
  type SavedTieBreaking,
} from '../_lib/wizard/award';
import { lineOfSentStep, savedStepsOf, type SavedStep } from '../_lib/wizard/workflow-steps';
import { revealRow, showProblemsAtFields } from './formProblems';
import { refillKeepingTyped, useRefillOnReload } from './formRefill';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** The rows of the screen, in its order: the first one with a problem is brought into view. */
const ROWS_IN_ORDER = [
  'tieBreaking',
  'confirmation',
  'steps',
  'reminders',
  'missedDeadline',
] as const;
export type AwardRow = (typeof ROWS_IN_ORDER)[number];

const ROW_OF_FIELD: Record<AwardField, AwardRow> = {
  tieBreaking: 'tieBreaking',
  confirmation: 'confirmation',
  confirmWithin: 'confirmation',
  onLapse: 'confirmation',
  steps: 'steps',
  reminderLeads: 'reminders',
  missedDeadlineAction: 'missedDeadline',
};

export const awardRowId = (row: AwardRow) => `award-${row}`;

function revealFirstOf(fields: readonly string[]): void {
  const rows = fields.map((field) => ROW_OF_FIELD[field as AwardField]);
  const first = ROWS_IN_ORDER.find((row) => rows.includes(row));
  if (first) revealRow(awardRowId(first));
}

const settingsOf = ({ reminderLeads, missedDeadlineAction }: AwardValues): AwardSettings => ({
  reminderLeads,
  missedDeadlineAction,
});

const NEW_STEP_IS_OPEN = 'Add or cancel the step that is open first.';
const SAVED_STEP_IS_OPEN = 'Save or cancel the step that is open first.';

/** A saved policy of the award. Its id is null while the save that set it is not read back yet. */
type Saved<Policy> = Omit<Policy, 'id'> & { id: string | null };

export interface AwardForm {
  form: UseFormReturn<AwardValues>;
  /** The form as it stands. */
  values: AwardValues;
  /** Changes fields of the form; what was said at them is taken back. */
  change: (values: Partial<AwardValues>) => void;
  /** The phase is set: its policies and its steps are saved things, a save changes its settings. */
  isSet: boolean;
  /** Offers can tie in this auction: how a tie is broken is asked. */
  canTie: boolean;
  /** A step of the winner is mandatory: what a missed deadline does is asked. */
  asksMissedDeadline: boolean;
  /** How the auction breaks a tie as it is saved, or null where it has no tie rule. */
  savedTieBreaking: Saved<SavedTieBreaking> | null;
  /** The award confirmation as it is saved, or null where the winner is awarded at the close. */
  savedConfirmation: Saved<Confirmation & { id: string }> | null;
  /** The steps after the auction that are saved, in the platform's order. */
  savedSteps: SavedStep[];
  /** The saved steps are those the auction reads back, with their ids: they can be changed. */
  stepsAreRead: boolean;
  /** Told while a step is open in its editor: a save would pass over what the editor holds. */
  setStepIsOpen: (open: boolean) => void;
  /** Checks and saves the form. Answers whether everything it holds is saved now. */
  save: () => Promise<boolean>;
}

export function useAwardForm(setup: AuctionSetup): AwardForm {
  const { auctionId, auction } = setup;
  const canTie = canOffersTie(auction);
  const isReadNow = isAwardSet(auction);
  // What the phase is follows the auction once no save is on its way: a tie rule replaced by
  // the other one leaves the phase empty for a moment, and that is not the phase unset.
  const [isRead, setIsRead] = useState(isReadNow);
  if (isRead !== isReadNow && !setup.saving) setIsRead(isReadNow);
  // The first save sets the phase; the read that shows it comes a moment later. Until then this
  // is what that save carried.
  const [sentHere, setSentHere] = useState<AwardValues | null>(null);
  const isSet = isRead || sentHere !== null;

  const [filledWith] = useState(() => awardValuesOf(setup.filledFrom));
  // The settings the auction holds as this form knows them: a later save sends what differs.
  const savedSettings = useRef(settingsOf(filledWith));
  const form = useForm<AwardValues>({
    resolver: zodResolver(awardRules({ isSet })) as Resolver<AwardValues>,
    defaultValues: filledWith,
  });
  const values = useWatch({ control: form.control }) as AwardValues;

  // Whether the phase is set follows the backend: it is once its first save is read back, and it
  // is no longer when the last thing it held is removed. Either way the form starts from what is saved.
  const wasRead = useRef(isRead);
  useEffect(() => {
    if (wasRead.current === isRead) return;
    wasRead.current = isRead;
    const held = awardValuesOf(auction);
    savedSettings.current = settingsOf(held);
    // What is typed and not saved (reminder leads, beside a tie rule just replaced) stays.
    refillKeepingTyped(form, held);
    setSentHere(null);
  }, [isRead, auction, form]);

  useRefillOnReload(setup.filledFrom, (read) => {
    const held = awardValuesOf(read);
    refillKeepingTyped(form, held);
    savedSettings.current = settingsOf(held);
  });

  // The backend drops the answer to a missed deadline with the last mandatory step, in the call
  // that deletes the step or makes it optional. The form follows: the next mandatory step asks
  // again, unanswered.
  const heldAnswer = savedMissedDeadlineActionOf(auction);
  useEffect(() => {
    if (heldAnswer !== '' || savedSettings.current.missedDeadlineAction === '') return;
    savedSettings.current = { ...savedSettings.current, missedDeadlineAction: '' };
    // The field has no input of its own to reset: the form takes "no answer" as what is saved,
    // and keeps everything else as it is typed.
    form.setValue('missedDeadlineAction', '');
    const asSaved: AwardValues = {
      ...(form.formState.defaultValues as AwardValues),
      missedDeadlineAction: '',
    };
    form.reset(asSaved, { keepValues: true, keepErrors: true });
  }, [heldAnswer, form]);

  const savedSteps = isRead
    ? savedStepsOf(auction, 'POST_AUCTION')
    : (sentHere?.steps ?? []).map(lineOfSentStep);
  const asksMissedDeadline = hasMandatoryStep(isSet ? savedSteps : values.steps);

  function change(changed: Partial<AwardValues>): void {
    // The answer to a missed deadline goes with the last mandatory step: the question comes
    // back unanswered with the next one.
    const dropsAnswer = changed.steps !== undefined && !hasMandatoryStep(changed.steps);
    const all: Partial<AwardValues> = dropsAnswer
      ? { ...changed, missedDeadlineAction: '' }
      : changed;
    for (const [name, value] of Object.entries(all)) {
      form.clearErrors(name as AwardField);
      form.setValue(name as AwardField, value, { shouldDirty: true });
    }
  }

  /** Sends what the form holds. Answers the form as it stands once that is saved. */
  async function send(toSend: AwardValues): Promise<AwardValues> {
    if (isSet) {
      const changed = awardSettingsChangeOf(savedSettings.current, toSend, { asksMissedDeadline });
      if (changed) {
        await setup.save((ifMatch) => changePostAuctionRules(api, auctionId, changed, ifMatch));
      }
      return toSend;
    }
    const rules = postAuctionRulesInputOf(toSend, { canTie });
    // Nothing asked for: the winner is awarded at the close, and there is nothing to save.
    if (!rules) return toSend;
    // The first save takes no `If-Match`; its answer is the setup's next version all the same.
    await setup.save(() => setPostAuctionRules(api, auctionId, rules));
    setSentHere(toSend);
    // The steps are saved now: they are no drafts of the form any more.
    return { ...toSend, steps: [] };
  }

  function showRefusal(error: unknown, sent: AwardValues): void {
    // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
    if (isAnsweredBySetup(error)) return;
    const problems = awardProblemsOf(error, sent);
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
      revealRow(awardRowId('steps'));
      return false;
    }
    // A set phase whose settings are as saved has nothing to check or send.
    const held = form.getValues();
    if (isSet && !awardSettingsChangeOf(savedSettings.current, held, { asksMissedDeadline })) {
      form.reset(held);
      return true;
    }
    let isSaved = false;
    await form.handleSubmit(
      async (checked) => {
        try {
          const kept = await send(checked);
          savedSettings.current = settingsOf(kept);
          form.reset(kept);
          isSaved = true;
        } catch (error) {
          showRefusal(error, checked);
        }
      },
      (problems) => revealFirstOf(Object.keys(problems)),
    )();
    return isSaved;
  }

  // Until the first save is read back, what it carried is what is saved.
  const tieJustSent =
    canTie && sentHere && sentHere.tieBreaking !== ''
      ? { id: null, type: sentHere.tieBreaking }
      : null;
  const confirmationJustSent = sentHere?.confirmation
    ? { id: null, confirmWithin: sentHere.confirmWithin, onLapse: sentHere.onLapse }
    : null;

  return {
    form,
    values,
    change,
    isSet,
    canTie,
    asksMissedDeadline,
    savedTieBreaking: isRead ? savedTieBreakingOf(auction) : tieJustSent,
    savedConfirmation: isRead ? savedConfirmationOf(auction) : confirmationJustSent,
    savedSteps,
    stepsAreRead: isRead,
    setStepIsOpen,
    save,
  };
}
