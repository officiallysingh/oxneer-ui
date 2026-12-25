'use client';

import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import { useSealedOfferChanges } from '../../../../_hooks/useSealedOfferChanges';
import type { ChangeOutcome } from '../../../../_hooks/useSetupChange';
import { directionOfAuction } from '../../../../_lib/wizard/clock';
import { AUCTION_OF } from '../../../../_lib/wizard/offer-rules';
import {
  NEW_SEALED_OFFERS,
  revisionsProblem,
  sealedOffersSummary,
  type SealedOfferValues,
} from '../../../../_lib/wizard/sealed';
import { MutedNote, WizardRow, WizardSection } from '../../ui/wizard-ui';
import { DoesNotApply, RowProblem } from '../DoesNotApply';
import { RuleIconButton } from '../RuleCardFrame';
import { SealedOfferFields } from './SealedOfferFields';

const EDITOR = 'Rules for sealed offers';

/** The policy edited on its own and saved on its own: the saved one, or a new one. */
function SealedOffersEditor({
  start,
  direction,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  start: SealedOfferValues;
  direction: 'FORWARD' | 'REVERSE';
  saveLabel: string;
  busy: boolean;
  onSave: (values: SealedOfferValues) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);

  function changeDraft(change: Partial<SealedOfferValues>) {
    setProblem(null);
    setDraft((before) => ({ ...before, ...change }));
  }

  async function save() {
    const ownProblem = revisionsProblem(draft.revisions);
    if (ownProblem) return setProblem(ownProblem);
    const outcome = await onSave(draft);
    if (!outcome.saved) setProblem(outcome.problem);
  }

  return (
    <div role="group" aria-label={EDITOR} className="space-y-3 bg-muted/30 px-3 py-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-xs font-semibold text-foreground">{EDITOR}</span>
        <span className="text-[11px] text-muted-foreground">
          {sealedOffersSummary(draft, direction)}
        </span>
      </div>
      <SealedOfferFields values={draft} direction={direction} onChange={changeDraft} />
      <RowProblem message={problem} />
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
 * The sealed offer policy an auction has saved, said in a line. Until the auction is published
 * it is changed on its own; a sealed auction needs it, so there it is never deleted. After a
 * change of the mechanism a sealed auction may hold none yet, and an open or a clocked one a
 * policy that no longer applies.
 */
export function SavedSealedOffers() {
  const setup = useAuctionSetup();
  const { savedMechanism, savedSealedOffers: saved } = useOfferRulesScreen();
  const changes = useSealedOfferChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const [isAskingToDelete, setIsAskingToDelete] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);
  const direction = directionOfAuction(setup.auction);
  const isSealed = savedMechanism === 'SEALED';
  const canChange = !setup.frozen;
  // Null while the policy just set is not read back yet: it is changed once it is.
  const policyId = saved?.id ?? null;

  async function closeWhenSaved(change: Promise<ChangeOutcome>): Promise<ChangeOutcome> {
    const outcome = await change;
    if (outcome.saved) setIsEditing(false);
    return outcome;
  }

  async function deletePolicy(id: string) {
    setIsAskingToDelete(false);
    setDeleteProblem(null);
    const outcome = await changes.remove(id);
    if (!outcome.saved) setDeleteProblem(outcome.problem);
  }

  function noPolicy() {
    if (!isSealed || !canChange)
      return <MutedNote>No rules for sealed offers are saved.</MutedNote>;
    if (isEditing) {
      return (
        <div className="rounded-md border border-border">
          <SealedOffersEditor
            start={NEW_SEALED_OFFERS}
            direction={direction}
            saveLabel="Add rules"
            busy={changes.busy}
            onSave={(values) => closeWhenSaved(changes.add(values))}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      );
    }
    return (
      <div className="space-y-2">
        <MutedNote>No rules for sealed offers are saved.</MutedNote>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditing(true)}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add the rules for sealed offers
        </Button>
      </div>
    );
  }

  function savedPolicy(policy: SealedOfferValues) {
    const canEdit = isSealed && canChange && policyId !== null;
    const canDelete = !isSealed && canChange && policyId !== null;
    if (isEditing && canEdit) {
      return (
        <SealedOffersEditor
          start={policy}
          direction={direction}
          saveLabel="Save rules"
          busy={changes.busy}
          onSave={(values) => closeWhenSaved(changes.change(policyId, values))}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm">
        <span className="min-w-0 flex-1 text-foreground">
          {sealedOffersSummary(policy, direction)}
        </span>
        {canEdit && (
          <RuleIconButton
            label="Edit the rules for sealed offers"
            disabled={changes.busy}
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </RuleIconButton>
        )}
        {canDelete && (
          <RuleIconButton
            label="Delete the rules for sealed offers"
            disabled={changes.busy}
            onClick={() => setIsAskingToDelete(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </RuleIconButton>
        )}
        {/* A policy that no longer applies is deleted, not changed. */}
        {!isSealed && savedMechanism && <DoesNotApply mechanism={savedMechanism} />}
      </div>
    );
  }

  return (
    <WizardSection title="Sealed offers" hint="As they are saved.">
      <WizardRow id={offerRulesRowId('revisions')} label="Replacing an offer">
        {saved ? (
          <div className="space-y-2">
            <div className="rounded-md border border-border">{savedPolicy(saved)}</div>
            <RowProblem message={deleteProblem} />
          </div>
        ) : (
          noPolicy()
        )}
      </WizardRow>
      <ConfirmDialog
        open={isAskingToDelete}
        title="Delete the rules for sealed offers?"
        description={
          saved && savedMechanism
            ? `${sealedOffersSummary(saved, direction)}. They do not apply to ${AUCTION_OF[savedMechanism]}.`
            : undefined
        }
        confirmLabel="Delete rules"
        onConfirm={() => policyId && void deletePolicy(policyId)}
        onCancel={() => setIsAskingToDelete(false)}
      />
    </WizardSection>
  );
}
