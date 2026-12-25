'use client';

import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useParticipationScreen } from '../../../_context';
import { useMinimumParticipantsChanges } from '../../../_hooks/useMinimumParticipantsChanges';
import { participationRowId } from '../../../_hooks/useParticipationForm';
import type { ChangeOutcome } from '../../../_hooks/useSetupChange';
import {
  minimumFieldsOf,
  minimumProblemsOf,
  minimumSummary,
  type Minimum,
  type MinimumFieldValues,
} from '../../../_lib/wizard/participation';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { WizardRow, WizardSection } from '../ui/wizard-ui';
import { MinimumParticipantsFields } from './MinimumParticipantsFields';
import { MINIMUM_HINT } from './MinimumParticipantsToSet';

const EDITOR = 'Minimum participants';
const NO_MINIMUM = 'No minimum number of participants.';

type FieldProblems = Partial<Record<keyof MinimumFieldValues, string>>;

/** The minimum edited on its own and saved on its own: the saved one, or a new one. */
function MinimumEditor({
  start,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  start: MinimumFieldValues;
  saveLabel: string;
  busy: boolean;
  onSave: (values: MinimumFieldValues) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [fieldProblems, setFieldProblems] = useState<FieldProblems>({});
  const [refusal, setRefusal] = useState<string | null>(null);

  function changeDraft(change: Partial<MinimumFieldValues>) {
    setFieldProblems({});
    setRefusal(null);
    setDraft((before) => ({ ...before, ...change }));
  }

  async function save() {
    const ownProblems = minimumProblemsOf(draft);
    if (Object.keys(ownProblems).length > 0) return setFieldProblems(ownProblems);
    const outcome = await onSave(draft);
    if (!outcome.saved) setRefusal(outcome.problem);
  }

  return (
    <div
      role="group"
      aria-label={EDITOR}
      className="space-y-3 rounded-md border border-border bg-muted/30 px-3 py-3"
    >
      <MinimumParticipantsFields values={draft} problems={fieldProblems} onChange={changeDraft} />
      <RowProblem message={refusal} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />}
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * The minimum participants of a set phase. They are a policy of the auction: until it is
 * published they are changed, removed, or added where the phase has none.
 */
export function SavedMinimumParticipants() {
  const setup = useAuctionSetup();
  const { savedMinimum: saved } = useParticipationScreen();
  const changes = useMinimumParticipantsChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const [isAskingToRemove, setIsAskingToRemove] = useState(false);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const canChange = !setup.frozen;
  // Null while the minimum just set is not read back yet: it is changed once it is.
  const policyId = saved?.id ?? null;

  async function closeWhenSaved(change: Promise<ChangeOutcome>): Promise<ChangeOutcome> {
    const outcome = await change;
    if (outcome.saved) setIsEditing(false);
    return outcome;
  }

  async function remove(id: string) {
    setIsAskingToRemove(false);
    setRemoveProblem(null);
    const outcome = await changes.remove(id);
    if (!outcome.saved) setRemoveProblem(outcome.problem);
  }

  function noMinimum() {
    if (!canChange) {
      return <p className="text-xs leading-snug text-muted-foreground">{NO_MINIMUM}</p>;
    }
    if (isEditing) {
      return (
        <MinimumEditor
          start={minimumFieldsOf(null)}
          saveLabel="Add minimum"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.add(values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-2">
        <p className="text-xs leading-snug text-muted-foreground">{NO_MINIMUM}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditing(true)}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a minimum
        </Button>
      </div>
    );
  }

  function savedMinimum(minimum: Minimum) {
    const canChangeIt = canChange && policyId !== null;
    if (isEditing && canChangeIt) {
      return (
        <MinimumEditor
          start={minimumFieldsOf(minimum)}
          saveLabel="Save minimum"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.change(policyId, values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-1.5 text-sm">
          <span className="min-w-0 flex-1 text-foreground">{minimumSummary(minimum)}</span>
          {canChangeIt && (
            <>
              <RuleIconButton
                label="Edit the minimum participants"
                disabled={changes.busy}
                onClick={() => setIsEditing(true)}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </RuleIconButton>
              <RuleIconButton
                label="Remove the minimum participants"
                disabled={changes.busy}
                onClick={() => setIsAskingToRemove(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </RuleIconButton>
            </>
          )}
        </div>
        <RowProblem message={removeProblem} />
      </div>
    );
  }

  return (
    <WizardSection title="Minimum participants" hint={MINIMUM_HINT}>
      <WizardRow
        id={participationRowId('minimum')}
        label="Minimum participants"
        description="How many must have qualified for the auction to start."
      >
        {saved ? savedMinimum(saved) : noMinimum()}
      </WizardRow>
      <ConfirmDialog
        open={isAskingToRemove}
        title="Remove the minimum participants?"
        description={
          saved
            ? `${minimumSummary(saved)}. Without it the auction starts however many have qualified.`
            : undefined
        }
        confirmLabel="Remove minimum"
        onConfirm={() => policyId && void remove(policyId)}
        onCancel={() => setIsAskingToRemove(false)}
      />
    </WizardSection>
  );
}
