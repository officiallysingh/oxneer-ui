'use client';

import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@oxneer/ui';

import {
  kindsStillToAdd,
  newStepDraft,
  stepKindLabel,
  stepLine,
  type StepDraft,
  type StepKind,
  type StepPhase,
} from '../../../_lib/wizard/workflow-steps';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { StepDraftEditor } from './StepDraftEditor';
import { StepLineRow } from './StepLineRow';

export const NO_STEPS = 'No steps: participants join directly.';

/** The step in the editor: a new one, or one of the list. */
interface Editing {
  step: StepDraft;
  isNew: boolean;
}

/** The kinds that can still be added, to pick one from. */
function AddStepMenu({ kinds, onPick }: { kinds: StepKind[]; onPick: (kind: StepKind) => void }) {
  if (kinds.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a step
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {kinds.map((kind) => (
          <DropdownMenuItem key={kind} onSelect={() => onPick(kind)}>
            {stepKindLabel(kind)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The steps of a phase that is not saved yet: a list the screen's form holds until its first
 * save sends them together. A step is added, changed and deleted here without a call.
 */
export function StepDrafts({
  steps,
  phase,
  problem,
  onChange,
}: {
  steps: StepDraft[];
  phase: StepPhase;
  /** What a refused save said about the steps. */
  problem: string | null;
  onChange: (steps: StepDraft[]) => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const made = useRef(0);

  function startNew(kind: StepKind) {
    made.current += 1;
    setEditing({ step: newStepDraft(kind, `draft-${made.current}`), isNew: true });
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
        <p className="text-xs leading-snug text-muted-foreground">{NO_STEPS}</p>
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
        <AddStepMenu kinds={kindsStillToAdd(steps.map((step) => step.kind))} onPick={startNew} />
      )}
    </div>
  );
}
