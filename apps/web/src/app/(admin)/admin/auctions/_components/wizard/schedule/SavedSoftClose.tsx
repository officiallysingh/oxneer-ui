'use client';

import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useScheduleScreen } from '../../../_context';
import { scheduleRowId } from '../../../_hooks/useScheduleForm';
import type { ChangeOutcome } from '../../../_hooks/useSetupChange';
import { useSoftCloseChanges } from '../../../_hooks/useSoftCloseChanges';
import { AUCTION_OF } from '../../../_lib/wizard/offer-rules';
import { savedMechanismOf } from '../../../_lib/wizard/saved-price-rules';
import {
  softCloseFieldProblemsOf,
  softCloseFieldsOf,
  softCloseOfFields,
  softCloseSummary,
  type SoftClose,
  type SoftCloseFieldValues,
} from '../../../_lib/wizard/schedule';
import { DoesNotApply, RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { MutedNote, WizardRow, WizardSection } from '../ui/wizard-ui';
import { SoftCloseFields } from './SoftCloseFields';
import { TimeOnBothClocks } from './TimeOnBothClocks';

const EDITOR = 'Soft close';
const NO_SOFT_CLOSE = 'No soft close: offers in the last moments do not extend the auction.';

type FieldProblems = Partial<Record<keyof SoftCloseFieldValues, string>>;

/** The soft close edited on its own and saved on its own: the saved one, or a new one. */
function SoftCloseEditor({
  start,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  start: SoftCloseFieldValues;
  saveLabel: string;
  busy: boolean;
  onSave: (values: SoftCloseFieldValues) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [fieldProblems, setFieldProblems] = useState<FieldProblems>({});
  const [refusal, setRefusal] = useState<string | null>(null);
  const softClose = softCloseOfFields(draft);

  function changeDraft(change: Partial<SoftCloseFieldValues>) {
    setFieldProblems({});
    setRefusal(null);
    setDraft((before) => ({ ...before, ...change }));
  }

  async function save() {
    const ownProblems = softCloseFieldProblemsOf(draft);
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
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-xs font-semibold text-foreground">{EDITOR}</span>
        {softClose && (
          <span className="text-[11px] text-muted-foreground">{softCloseSummary(softClose)}</span>
        )}
      </div>
      <SoftCloseFields values={draft} problems={fieldProblems} onChange={changeDraft} />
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
 * The soft close an auction has saved, said in a line. From the first save of the schedule on
 * it is a policy of its own: until the auction is published it is changed, removed, or added
 * where an open auction has none. After a change of the mechanism an auction that is open no
 * longer may still hold one, which is then only deleted.
 */
export function SavedSoftClose() {
  const setup = useAuctionSetup();
  const { savedSoftClose: saved, softCloseOffer, zone } = useScheduleScreen();
  const changes = useSoftCloseChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const [isAskingToRemove, setIsAskingToRemove] = useState(false);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const mechanism = savedMechanismOf(setup.auction);
  const applies = softCloseOffer === 'offered';
  // Held by an auction that was open when it was set and is sealed or clocked now.
  const leftBehind = mechanism !== null && !applies ? mechanism : null;
  const canChange = !setup.frozen;
  // Null while the soft close just set is not read back yet: it is changed once it is.
  const policyId = saved?.id ?? null;
  const latestClose = setup.auction.latestPossibleClose;
  const removal = leftBehind ? 'Delete' : 'Remove';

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

  function noSoftClose() {
    if (softCloseOffer === 'needs-offer-rules') {
      return (
        <div className="space-y-2">
          <p className="text-xs leading-snug text-muted-foreground">{NO_SOFT_CLOSE}</p>
          <MutedNote>Choose the open mechanism in Offer rules first</MutedNote>
        </div>
      );
    }
    if (!applies || !canChange) {
      return <p className="text-xs leading-snug text-muted-foreground">{NO_SOFT_CLOSE}</p>;
    }
    if (isEditing) {
      return (
        <SoftCloseEditor
          start={softCloseFieldsOf(null)}
          saveLabel="Add soft close"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.add(values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-2">
        <p className="text-xs leading-snug text-muted-foreground">{NO_SOFT_CLOSE}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditing(true)}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a soft close
        </Button>
      </div>
    );
  }

  function savedSoftClose(softClose: SoftClose) {
    const canEdit = applies && canChange && policyId !== null;
    const canRemove = canChange && policyId !== null;
    if (isEditing && canEdit) {
      return (
        <SoftCloseEditor
          start={softCloseFieldsOf(softClose)}
          saveLabel="Save soft close"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.change(policyId, values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-1.5 text-sm">
          <span className="min-w-0 flex-1 text-foreground">{softCloseSummary(softClose)}</span>
          {canEdit && (
            <RuleIconButton
              label="Edit the soft close"
              disabled={changes.busy}
              onClick={() => setIsEditing(true)}
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </RuleIconButton>
          )}
          {canRemove && (
            <RuleIconButton
              label={`${removal} the soft close`}
              disabled={changes.busy}
              onClick={() => setIsAskingToRemove(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </RuleIconButton>
          )}
          {/* A soft close that no longer applies is deleted, not changed. */}
          {leftBehind && <DoesNotApply mechanism={leftBehind} />}
        </div>
        {latestClose && !leftBehind && (
          <TimeOnBothClocks
            lead="At the latest the auction closes"
            instant={new Date(latestClose)}
            zone={zone}
          />
        )}
        <RowProblem message={removeProblem} />
      </div>
    );
  }

  return (
    <WizardSection title="Soft close" hint="As it is saved.">
      <WizardRow
        id={scheduleRowId('softClose')}
        label="Soft close"
        description="Whether an offer near the end extends the auction."
      >
        {saved ? savedSoftClose(saved) : noSoftClose()}
      </WizardRow>
      <ConfirmDialog
        open={isAskingToRemove}
        title={`${removal} the soft close?`}
        description={
          saved
            ? `${softCloseSummary(saved)}. ${
                leftBehind
                  ? `It does not apply to ${AUCTION_OF[leftBehind]}.`
                  : 'Without it, offers in the last moments do not extend the auction.'
              }`
            : undefined
        }
        confirmLabel={`${removal} soft close`}
        onConfirm={() => policyId && void remove(policyId)}
        onCancel={() => setIsAskingToRemove(false)}
      />
    </WizardSection>
  );
}
