'use client';

import type { Choice, MissedDeadlineActionName } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { useChoices } from '../../../_hooks/useChoices';
import { MISSED_DEADLINE_IS_READ, MISSED_DEADLINE_WORDS } from '../../../_lib/wizard/award';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { ListNotRead } from '../ui/ListNotRead';
import { ChoiceList, MutedNote, OptionRow, WizardRow, WizardSection } from '../ui/wizard-ui';

const TITLE = 'When the winner misses a deadline';

/** What an answer means: its sentence, and what else the auctioneer should know of it. */
function MeaningOf({ choice }: { choice: Choice }) {
  const words = MISSED_DEADLINE_WORDS[choice.name];
  if (!words) return choice.label;
  return (
    <>
      {words.says}
      {words.hints.map((hint) => (
        <span key={hint} className="mt-1 block">
          {hint}
        </span>
      ))}
    </>
  );
}

/** The two answers, neither preset: the backend has no default, and participants read the choice. */
function Answers() {
  const setup = useAuctionSetup();
  const { values, change } = useAwardScreen();
  const { choices, isPending, failed, readAgain } = useChoices('missedDeadlineActions');

  if (failed)
    return <ListNotRead what="The answers to a missed deadline" onReadAgain={readAgain} />;
  if (isPending) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading the answers to a missed deadline"
        className="space-y-1.5"
      >
        <Skeleton className="h-14 rounded-md" />
        <Skeleton className="h-14 rounded-md" />
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-label={TITLE}>
      <ChoiceList>
        {choices.map((choice) => (
          <OptionRow
            key={choice.name}
            title={MISSED_DEADLINE_WORDS[choice.name]?.title ?? choice.label}
            description={<MeaningOf choice={choice} />}
            selected={values.missedDeadlineAction === choice.name}
            disabled={setup.frozen}
            onClick={() =>
              change({ missedDeadlineAction: choice.name as MissedDeadlineActionName })
            }
          />
        ))}
      </ChoiceList>
    </div>
  );
}

/**
 * What a missed deadline of a mandatory step does to the award. Asked only while a step of the
 * winner is mandatory: without one the backend refuses an answer.
 */
export function MissedDeadlineChoice() {
  const { form } = useAwardScreen();

  return (
    <WizardSection title={TITLE} hint="Needed while a step of the winner is mandatory.">
      <WizardRow
        id={awardRowId('missedDeadline')}
        label="Missed deadline"
        description="What becomes of the award."
      >
        <div className="space-y-2">
          <Answers />
          <RowProblem message={form.formState.errors.missedDeadlineAction?.message ?? null} />
          <MutedNote>{MISSED_DEADLINE_IS_READ}</MutedNote>
        </div>
      </WizardRow>
    </WizardSection>
  );
}
