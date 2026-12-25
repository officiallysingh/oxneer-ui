'use client';

import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';

import { useStepRules } from '../../../_hooks/useStepRules';
import {
  PHASE_WORDS,
  kindsStillToAdd,
  newStepDraft,
  nextDraftKey,
  stepKindLabel,
  stepLine,
  type StepDraft,
  type StepKind,
  type StepPhase,
} from '../../../_lib/wizard/workflow-steps';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { AddStepMenu } from './AddStepMenu';
import { StepDraftEditor } from './StepDraftEditor';
import { StepLineRow } from './StepLineRow';

/** The step in the editor: a new one, or one of the list. */
interface Editing {
  step: StepDraft;
  isNew: boolean;
}

/**
 * The steps of a phase that is not saved yet: a list the screen's form holds until its first
 * save sends them together. A step is added, changed and deleted here without a call.
 */
export function StepDrafts({
  steps,
  phase,
  heldElsewhere,
  problem,
  onChange,
  onEditingChange,
}: {
  steps: StepDraft[];
  phase: StepPhase;
  /** The kinds of the steps the auction has saved: some are taken once across both phases. */
  heldElsewhere: readonly string[];
  /** What a refused save said about the steps. */
  problem: string | null;
  onChange: (steps: StepDraft[]) => void;
  /** Told whether a step is open in its editor: the screen's save waits for it. */
  onEditingChange: (isEditing: boolean) => void;
}) {
  const { direction } = useStepRules(phase);
  const [editing, setEditing] = useState<Editing | null>(null);

  const isEditing = editing !== null;
  useEffect(() => {
    onEditingChange(isEditing);
    return () => onEditingChange(false);
  }, [isEditing, onEditingChange]);

  function startNew(kind: StepKind) {
    // From the list, not from a count kept here: the list outlives this screen being left.
    setEditing({ step: newStepDraft(kind, nextDraftKey(steps), direction), isNew: true });
  }

  function keep(step: StepDraft) {
    const isInList = steps.some((held) => held.key === step.key);
    onChange(
      isInList ? steps.map((held) => (held.key === step.key ? step : held)) : [...steps, step],
    );
    setEditing(null);
  }

  const shown = steps.filter((step) => step.key !== editing?.step.key);

  return (
    <div className="space-y-2">
      {steps.length === 0 && !editing && (
        <p className="text-xs leading-snug text-muted-foreground">{PHASE_WORDS[phase].noSteps}</p>
      )}
      {shown.length > 0 && (
        <ul className="space-y-1.5">
          {shown.map((step) => (
            <StepLineRow
              key={step.key}
              name={step.name}
              kindLabel={stepKindLabel(step.kind)}
              line={stepLine(step, phase)}
            >
              <RuleIconButton
                label={`Edit ${step.name}`}
                disabled={editing !== null}
                onClick={() => setEditing({ step, isNew: false })}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </RuleIconButton>
              <RuleIconButton
                label={`Delete ${step.name}`}
                disabled={editing !== null}
                onClick={() => onChange(steps.filter((held) => held.key !== step.key))}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </RuleIconButton>
            </StepLineRow>
          ))}
        </ul>
      )}
      {editing && (
        <StepDraftEditor
          // A new editor for each step: it starts from that step.
          key={editing.step.key}
          title={
            editing.isNew
              ? `New step: ${stepKindLabel(editing.step.kind)}`
              : `Step: ${editing.step.name}`
          }
          start={editing.step}
          phase={phase}
          saveLabel={editing.isNew ? 'Add step' : 'Done'}
          onSave={keep}
          onCancel={() => setEditing(null)}
        />
      )}
      <RowProblem message={problem} />
      {!editing && (
        <AddStepMenu
          kinds={kindsStillToAdd([...heldElsewhere, ...steps.map((step) => step.kind)], phase)}
          onPick={startNew}
        />
      )}
    </div>
  );
}
