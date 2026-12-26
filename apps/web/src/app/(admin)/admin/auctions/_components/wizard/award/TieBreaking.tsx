'use client';

import { useState } from 'react';
import type { TieBreakingPolicyType } from '@oxneer/api';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { useTieBreakingChanges } from '../../../_hooks/useAwardPolicyChanges';
import { useSavedLine } from '../../../_hooks/useSavedLine';
import type { ChangeOutcome } from '../../../_hooks/useSetupChange';
import { withSavedLine } from '../../../_lib/wizard/saved-lines';
import {
  NO_TIE_RULE,
  TIE_CHOICES,
  TIE_RULE_LEFT_BEHIND,
  TIE_RULE_NEEDED,
  isTieRuleLeftBehind,
  tieBreakingInputOf,
} from '../../../_lib/wizard/award';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { InlineEditor, SavedLine } from '../ui/InlineEditor';
import { PolicyDescription } from '../ui/LiveDescription';
import { ChoiceCardGroup, WizardRow } from '../ui/wizard-ui';

const LABEL = 'Tie-breaking';
const DESCRIPTION = 'Offers can tie in this auction: which of them wins.';

type Chosen = TieBreakingPolicyType | '';

/**
 * The two tie rules to choose from, neither of them preset. Under them the platform says what
 * the chosen one does.
 */
function TieChoices({
  chosen,
  onChoose,
}: {
  chosen: Chosen;
  onChoose: (type: TieBreakingPolicyType) => void;
}) {
  return (
    <div className="space-y-3">
      <ChoiceCardGroup<string>
        label={LABEL}
        columns={2}
        options={TIE_CHOICES}
        value={chosen}
        onChange={(value) => {
          const choice = TIE_CHOICES.find((one) => one.value === value);
          if (choice) onChoose(choice.value);
        }}
      />
      <PolicyDescription policy={chosen ? tieBreakingInputOf(chosen) : null} />
    </div>
  );
}

/** How a tie is broken, before the first save: a part of the screen's one form. */
function TieBreakingToSet() {
  const { form, values, change } = useAwardScreen();

  return (
    <div className="space-y-2">
      <TieChoices chosen={values.tieBreaking} onChoose={(tieBreaking) => change({ tieBreaking })} />
      <RowProblem message={form.formState.errors.tieBreaking?.message ?? null} />
    </div>
  );
}

/** The tie rule chosen on its own and saved on its own: another one, or a first one. */
function TieRuleEditor({
  start,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  start: Chosen;
  saveLabel: string;
  busy: boolean;
  onSave: (type: TieBreakingPolicyType) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [chosen, setChosen] = useState<Chosen>(start);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    if (chosen === '') return setProblem(TIE_RULE_NEEDED);
    const outcome = await onSave(chosen);
    if (!outcome.saved) setProblem(outcome.problem);
  }

  return (
    <InlineEditor
      label="Tie rule"
      saveLabel={saveLabel}
      busy={busy}
      problem={problem}
      onSave={() => void save()}
      onCancel={onCancel}
    >
      <TieChoices
        chosen={chosen}
        onChoose={(type) => {
          setProblem(null);
          setChosen(type);
        }}
      />
    </InlineEditor>
  );
}

/**
 * The tie rule of a set phase. It is a policy of the auction: until the auction is published
 * it is changed to the other one, removed, or chosen where the phase has none. One left behind
 * on an auction whose offers can't tie any more is only deleted.
 */
function SavedTieBreaking() {
  const setup = useAuctionSetup();
  const { savedTieBreaking: saved } = useAwardScreen();
  const changes = useTieBreakingChanges(setup);
  // The label of the editor's save is the one it was opened with, also while the saved rule
  // is on its way out for the other one.
  const [editing, setEditing] = useState<'change' | 'add' | null>(null);
  const [isAskingToRemove, setIsAskingToRemove] = useState(false);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const leftBehind = isTieRuleLeftBehind(setup.auction);
  const canChange = !setup.frozen;
  // Null while the tie rule just set is not read back yet: it is changed once it is.
  const policyId = saved?.id ?? null;
  const savedLine = useSavedLine(policyId);
  const removal = leftBehind ? 'Delete' : 'Remove';

  function saveOf(type: TieBreakingPolicyType): Promise<ChangeOutcome> {
    if (!saved || policyId === null) return changes.add(type);
    if (saved.type === type) return Promise.resolve({ saved: true });
    return changes.replace(policyId, type);
  }

  async function save(type: TieBreakingPolicyType): Promise<ChangeOutcome> {
    const outcome = await saveOf(type);
    if (outcome.saved) setEditing(null);
    return outcome;
  }

  async function remove(id: string) {
    setIsAskingToRemove(false);
    setRemoveProblem(null);
    const outcome = await changes.remove(id);
    if (!outcome.saved) setRemoveProblem(outcome.problem);
  }

  function content() {
    if (editing && canChange && !leftBehind) {
      return (
        <TieRuleEditor
          start={saved?.type ?? ''}
          saveLabel={editing === 'change' ? 'Save tie rule' : 'Add tie rule'}
          busy={changes.busy}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      );
    }
    if (!saved) {
      return (
        <div className="space-y-2">
          <p className="text-xs leading-snug text-muted-foreground">{NO_TIE_RULE}</p>
          {canChange && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing('add')}
              className="h-8 gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              Choose a tie rule
            </Button>
          )}
        </div>
      );
    }
    const canChangeIt = canChange && policyId !== null;
    return (
      <div className="space-y-1.5">
        <SavedLine id={policyId}>
          {canChangeIt && !leftBehind && (
            <RuleIconButton
              label="Change the tie rule"
              disabled={changes.busy}
              onClick={() => setEditing('change')}
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </RuleIconButton>
          )}
          {canChangeIt && (
            <RuleIconButton
              label={`${removal} the tie rule`}
              disabled={changes.busy}
              onClick={() => setIsAskingToRemove(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </RuleIconButton>
          )}
          {leftBehind && (
            <span className="basis-full text-[11px] text-warning">{TIE_RULE_LEFT_BEHIND}</span>
          )}
        </SavedLine>
        <RowProblem message={removeProblem} />
      </div>
    );
  }

  return (
    <>
      {content()}
      <ConfirmDialog
        open={isAskingToRemove}
        title={`${removal} the tie rule?`}
        description={
          saved
            ? withSavedLine(
                savedLine.line,
                leftBehind
                  ? 'Offers can’t tie in this auction.'
                  : 'Offers can tie in this auction: without a tie rule it can’t be published.',
              )
            : undefined
        }
        confirmLabel={`${removal} tie rule`}
        onConfirm={() => policyId && void remove(policyId)}
        onCancel={() => setIsAskingToRemove(false)}
      />
    </>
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
