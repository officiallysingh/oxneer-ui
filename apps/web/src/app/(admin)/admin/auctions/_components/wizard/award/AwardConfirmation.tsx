'use client';

import { Button, Switch } from '@oxneer/ui';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useAwardScreen } from '../../../_context';
import { awardRowId } from '../../../_hooks/useAwardForm';
import { useConfirmationChanges } from '../../../_hooks/useAwardPolicyChanges';
import type { ChangeOutcome } from '../../../_hooks/useSetupChange';
import {
  NEW_AWARD,
  NO_CONFIRMATION,
  confirmWithinProblemOf,
  confirmationSummary,
  type Confirmation,
} from '../../../_lib/wizard/award';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { InlineEditor, SavedLine } from '../ui/InlineEditor';
import { WizardRow } from '../ui/wizard-ui';
import { AwardConfirmationFields } from './AwardConfirmationFields';

const NEW_CONFIRMATION: Confirmation = {
  confirmWithin: NEW_AWARD.confirmWithin,
  onLapse: NEW_AWARD.onLapse,
};

/** The confirmation before the first save: a part of the screen's one form. */
function AwardConfirmationToSet() {
  const { form, values, change } = useAwardScreen();
  const id = useId();
  const { errors } = form.formState;
  const isFilledIn = confirmWithinProblemOf(values.confirmWithin) === null;

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5">
        <Switch
          id={`${id}-on`}
          checked={values.confirmation}
          onCheckedChange={(confirmation) => change({ confirmation })}
          aria-label="Award confirmation"
        />
        <label htmlFor={`${id}-on`} className="text-xs leading-snug text-foreground">
          I confirm the award before the winner is awarded
        </label>
      </div>
      {values.confirmation ? (
        <>
          <AwardConfirmationFields
            values={values}
            problems={{
              confirmWithin: errors.confirmWithin?.message,
              onLapse: errors.onLapse?.message,
            }}
            onChange={change}
          />
          {isFilledIn && (
            <p className="text-[11px] leading-snug text-foreground">
              {confirmationSummary(values)}
            </p>
          )}
        </>
      ) : (
        <p className="text-[11px] leading-snug text-muted-foreground">{NO_CONFIRMATION}</p>
      )}
    </div>
  );
}

/** The confirmation edited on its own and saved on its own: the saved one, or a new one. */
function ConfirmationEditor({
  start,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  start: Confirmation;
  saveLabel: string;
  busy: boolean;
  onSave: (values: Confirmation) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [timeProblem, setTimeProblem] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);

  function changeDraft(change: Partial<Confirmation>) {
    setTimeProblem(null);
    setRefusal(null);
    setDraft((before) => ({ ...before, ...change }));
  }

  async function save() {
    const ownProblem = confirmWithinProblemOf(draft.confirmWithin);
    if (ownProblem) return setTimeProblem(ownProblem);
    const outcome = await onSave(draft);
    if (!outcome.saved) setRefusal(outcome.problem);
  }

  return (
    <InlineEditor
      label="Award confirmation"
      saveLabel={saveLabel}
      busy={busy}
      problem={refusal}
      onSave={() => void save()}
      onCancel={onCancel}
    >
      <AwardConfirmationFields
        values={draft}
        problems={{ confirmWithin: timeProblem ?? undefined }}
        onChange={changeDraft}
      />
    </InlineEditor>
  );
}

/**
 * The confirmation of a set phase. It is a policy of the auction: until the auction is
 * published it is changed, removed, or added where the phase has none.
 */
function SavedAwardConfirmation() {
  const setup = useAuctionSetup();
  const { savedConfirmation: saved } = useAwardScreen();
  const changes = useConfirmationChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const [isAskingToRemove, setIsAskingToRemove] = useState(false);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const canChange = !setup.frozen;
  // Null while the confirmation just set is not read back yet: it is changed once it is.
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

  function noConfirmation() {
    if (isEditing && canChange) {
      return (
        <ConfirmationEditor
          start={NEW_CONFIRMATION}
          saveLabel="Add confirmation"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.add(values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-2">
        <p className="text-xs leading-snug text-foreground">{NO_CONFIRMATION}</p>
        {canChange && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(true)}
            className="h-8 gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add a confirmation
          </Button>
        )}
      </div>
    );
  }

  function savedConfirmation(confirmation: Confirmation) {
    const canChangeIt = canChange && policyId !== null;
    if (isEditing && canChangeIt) {
      return (
        <ConfirmationEditor
          start={{ confirmWithin: confirmation.confirmWithin, onLapse: confirmation.onLapse }}
          saveLabel="Save confirmation"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.change(policyId, values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-1.5">
        <SavedLine text={confirmationSummary(confirmation)}>
          {canChangeIt && (
            <>
              <RuleIconButton
                label="Edit the award confirmation"
                disabled={changes.busy}
                onClick={() => setIsEditing(true)}
              >
                <Pencil className="h-4 w-4" aria-hidden />
              </RuleIconButton>
              <RuleIconButton
                label="Remove the award confirmation"
                disabled={changes.busy}
                onClick={() => setIsAskingToRemove(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </RuleIconButton>
            </>
          )}
        </SavedLine>
        <RowProblem message={removeProblem} />
      </div>
    );
  }

  return (
    <>
      {saved ? savedConfirmation(saved) : noConfirmation()}
      <ConfirmDialog
        open={isAskingToRemove}
        title="Remove the award confirmation?"
        description={
          saved
            ? `${confirmationSummary(saved)}. Without it the winner is awarded at the close.`
            : undefined
        }
        confirmLabel="Remove confirmation"
        onConfirm={() => policyId && void remove(policyId)}
        onCancel={() => setIsAskingToRemove(false)}
      />
    </>
  );
}

/** Whether the auctioneer confirms the award, by when, and what a lapse does. Optional. */
export function AwardConfirmation({ asSaved }: { asSaved: boolean }) {
  return (
    <WizardRow
      id={awardRowId('confirmation')}
      label="Award confirmation"
      description="Whether you look at the result before the winner is awarded."
    >
      {asSaved ? <SavedAwardConfirmation /> : <AwardConfirmationToSet />}
    </WizardRow>
  );
}
