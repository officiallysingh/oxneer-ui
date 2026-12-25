'use client';

import { useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { TIE_CHOICES, tieBreakingSummary } from '../../../_lib/wizard/award';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { ChoiceCardGroup, WizardRow } from '../ui/wizard-ui';

const LABEL = 'Tie-breaking';
const DESCRIPTION = 'Offers can tie in this auction: which of them wins.';

/** How a tie is broken, before the first save: a part of the screen's one form. */
function TieBreakingToSet() {
  const { form, values, change } = useAwardScreen();

  return (
    <div className="space-y-2">
      <ChoiceCardGroup<string>
        label={LABEL}
        columns={2}
        options={TIE_CHOICES}
        value={values.tieBreaking}
        onChange={(chosen) => {
          const choice = TIE_CHOICES.find((one) => one.value === chosen);
          if (choice) change({ tieBreaking: choice.value });
        }}
      />
      <RowProblem message={form.formState.errors.tieBreaking?.message ?? null} />
    </div>
  );
}

/** How the auction breaks a tie as it is saved. */
function SavedTieBreaking() {
  const { savedTieBreaking } = useAwardScreen();

  if (!savedTieBreaking) {
    return <p className="text-xs leading-snug text-muted-foreground">No tie rule is chosen.</p>;
  }
  return (
    <p className="text-xs leading-snug text-foreground">{tieBreakingSummary(savedTieBreaking)}</p>
  );
}

/**
 * How a tie is broken. Asked only where offers can tie: a sealed auction and a clock that runs
 * until one participant is left. A tie rule the auction holds is shown wherever it is.
 */
export function TieBreaking({ asSaved }: { asSaved: boolean }) {
  const { canTie, savedTieBreaking } = useAwardScreen();
  const isShown = canTie || (asSaved && savedTieBreaking !== null);
  if (!isShown) return null;

  return (
    <WizardRow id={awardRowId('tieBreaking')} label={LABEL} description={DESCRIPTION}>
      {asSaved ? <SavedTieBreaking /> : <TieBreakingToSet />}
    </WizardRow>
  );
}
