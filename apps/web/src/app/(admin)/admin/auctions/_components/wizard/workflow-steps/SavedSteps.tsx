'use client';

import { useEffect, useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup } from '../../../_context';
import { useSavedStepChanges } from '../../../_hooks/useSavedStepChanges';
import { useStepRules } from '../../../_hooks/useStepRules';
import { approvalWords } from '../../../_lib/wizard/form-types';
import {
  PARTICIPATION_FORM_STEP,
  PHASE_WORDS,
  isPaymentKind,
  kindsStillToAdd,
  newStepDraft,
  stepKindLabel,
  stepLine,
  type SavedStep,
  type StepDraft,
  type StepKind,
  type StepPhase,
  type StepProblems,
} from '../../../_lib/wizard/workflow-steps';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { AddStepMenu } from './AddStepMenu';
import { StepDraftEditor } from './StepDraftEditor';
import { StepLineRow } from './StepLineRow';

const PARTICIPANT_ONLY = 'Only the participant can complete it';

/** The step in the editor: a saved one being changed, or a new one (`saved` null). */
interface Editing {
  draft: StepDraft;
  saved: SavedStep | null;
}

const PAID_WORDS = { ONLINE: 'paid online', OFFLINE: 'paid offline' } as const;

/** What else a line says of its step: who alone can do it, who approves it, how it is paid. */
function noteOf(step: SavedStep): string | null {
  const notes = [
    step.participantOnly ? PARTICIPANT_ONLY : null,
    step.draft?.kind === PARTICIPATION_FORM_STEP ? approvalWords(step.draft.manualApproval) : null,
    step.draft && isPaymentKind(step.draft.kind) ? PAID_WORDS[step.draft.mode] : null,
  ].filter(Boolean);
  return notes.length > 0 ? notes.join(' · ') : null;
}

/** What deleting a step takes away, said before it is done. */
function deletionOf(step: SavedStep, phase: StepPhase): string {
  if (step.draft?.tncBlobId) return 'Its uploaded document is deleted with it.';
  return `${PHASE_WORDS[phase].who} ${phase === 'PRE_AUCTION' ? 'are' : 'is'} no longer asked for it.`;
}

/**
 * The steps of a saved phase, in the order the platform gives them. Each is a thing of its own:
 * changed whole, deleted after a question, and a new one added, one call each. No step is moved:
 * the platform places each kind. `canChange` is false for a published auction, and until the
 * steps a first save just sent are read back with their ids.
 */
export function SavedSteps({
  steps,
  phase,
  heldKinds,
  canChange,
  problem,
  onEditingChange,
}: {
  steps: SavedStep[];
  phase: StepPhase;
  /** The kinds of all the auction's steps: some are taken once across both phases. */
  heldKinds: readonly string[];
  canChange: boolean;
  /** What the screen's save said about the steps. */
  problem: string | null;
  /** Told whether a step is open in its editor: the screen's save waits for it. */
  onEditingChange: (isEditing: boolean) => void;
}) {
  const setup = useAuctionSetup();
  const changes = useSavedStepChanges(setup, phase);
  const { direction } = useStepRules(phase);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [asking, setAsking] = useState<SavedStep | null>(null);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const made = useRef(0);

  const isEditing = editing !== null;
  useEffect(() => {
    onEditingChange(isEditing);
    return () => onEditingChange(false);
  }, [isEditing, onEditingChange]);

  function startNew(kind: StepKind) {
    made.current += 1;
    setEditing({ draft: newStepDraft(kind, `new-${made.current}`, direction), saved: null });
  }

  async function save(draft: StepDraft, saved: SavedStep | null): Promise<StepProblems | null> {
    const outcome = await (saved ? changes.change(saved.id, draft) : changes.add(draft));
    if (!outcome.saved) return outcome.problem;
    setEditing(null);
    return null;
  }

  async function remove(step: SavedStep) {
    setAsking(null);
    setRemoveProblem(null);
    const outcome = await changes.remove(step.id);
    if (!outcome.saved) setRemoveProblem(outcome.problem?.step ?? null);
  }

  const isIdle = editing === null && !changes.busy;
  const shown = steps.filter((step) => step.id !== editing?.saved?.id);

  return (
    <div className="space-y-2">
      {steps.length === 0 && !editing && (
        <p className="text-xs leading-snug text-muted-foreground">{PHASE_WORDS[phase].noSteps}</p>
      )}
      {shown.length > 0 && (
        <ul className="space-y-1.5">
          {shown.map((step) => (
            <StepLineRow
              key={step.id}
              name={step.name}
              kindLabel={step.kindLabel}
              line={stepLine(step, phase)}
              note={noteOf(step)}
            >
              {canChange && step.draft && (
                <RuleIconButton
                  label={`Edit ${step.name}`}
                  disabled={!isIdle}
                  onClick={() => step.draft && setEditing({ draft: step.draft, saved: step })}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </RuleIconButton>
              )}
              {canChange && (
                <RuleIconButton
                  label={`Delete ${step.name}`}
                  disabled={!isIdle}
                  onClick={() => setAsking(step)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </RuleIconButton>
              )}
            </StepLineRow>
          ))}
        </ul>
      )}
      {editing && (
        <StepDraftEditor
          // A new editor for each step: it starts from that step.
          key={editing.draft.key}
          title={
            editing.saved
              ? `Step: ${editing.saved.name}`
              : `New step: ${stepKindLabel(editing.draft.kind)}`
          }
          start={editing.draft}
          phase={phase}
          saveLabel={editing.saved ? 'Save step' : 'Add step'}
          saved={editing.saved?.draft ?? undefined}
          busy={changes.busy}
          onSave={(draft) => save(draft, editing.saved)}
          onCancel={() => setEditing(null)}
        />
      )}
      <RowProblem message={removeProblem ?? problem} />
      {canChange && !editing && (
        <AddStepMenu
          kinds={kindsStillToAdd(heldKinds, phase)}
          disabled={changes.busy}
          onPick={startNew}
        />
      )}
      <ConfirmDialog
        open={asking !== null}
        title={`Delete the step “${asking?.name ?? ''}”?`}
        description={asking ? deletionOf(asking, phase) : undefined}
        confirmLabel="Delete step"
        onConfirm={() => asking && void remove(asking)}
        onCancel={() => setAsking(null)}
      />
    </div>
  );
}
