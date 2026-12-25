'use client';

import { useState } from 'react';
import { Loader2, Pencil } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import { useSealedOfferChanges } from '../../../../_hooks/useSealedOfferChanges';
import type { ChangeOutcome } from '../../../../_hooks/useSetupChange';
import { directionOfAuction } from '../../../../_lib/wizard/clock';
import {
  revisionsProblem,
  sealedOffersSummary,
  type SealedOfferValues,
} from '../../../../_lib/wizard/sealed';
import { MutedNote, WizardRow, WizardSection } from '../../ui/wizard-ui';
import { RuleIconButton } from '../RuleCardFrame';
import { SealedOfferFields } from './SealedOfferFields';

const EDITOR = 'Rules for sealed offers';

/** The saved policy edited on its own and saved on its own. */
function SealedOffersEditor({
  saved,
  direction,
  busy,
  onSave,
  onCancel,
}: {
  saved: SealedOfferValues;
  direction: 'FORWARD' | 'REVERSE';
  busy: boolean;
  onSave: (values: SealedOfferValues) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(saved);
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
      {problem && (
        <p role="alert" className="text-[11px] text-destructive">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />}
          Save rules
        </Button>
      </div>
    </div>
  );
}

/**
 * The sealed offer policy a sealed auction has saved, said in a line. Until the auction is
 * published it is changed on its own; a sealed auction needs it, so it is never deleted.
 */
export function SavedSealedOffers() {
  const setup = useAuctionSetup();
  const { savedSealedOffers: saved } = useOfferRulesScreen();
  const changes = useSealedOfferChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const direction = directionOfAuction(setup.auction);
  const policyId = saved?.id ?? null;
  const canChange = policyId !== null && !setup.frozen;

  async function saveChange(values: SealedOfferValues): Promise<ChangeOutcome> {
    const outcome = await changes.change(policyId!, values);
    if (outcome.saved) setIsEditing(false);
    return outcome;
  }

  return (
    <WizardSection title="Sealed offers" hint="As they are saved.">
      <WizardRow id={offerRulesRowId('revisions')} label="Replacing an offer">
        {!saved ? (
          <MutedNote>No rules for sealed offers are saved.</MutedNote>
        ) : (
          <div className="rounded-md border border-border">
            {isEditing && canChange ? (
              <SealedOffersEditor
                saved={saved}
                direction={direction}
                busy={changes.busy}
                onSave={saveChange}
                onCancel={() => setIsEditing(false)}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1 text-foreground">
                  {sealedOffersSummary(saved, direction)}
                </span>
                {canChange && (
                  <RuleIconButton
                    label="Edit the rules for sealed offers"
                    disabled={changes.busy}
                    onClick={() => setIsEditing(true)}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </RuleIconButton>
                )}
              </div>
            )}
          </div>
        )}
      </WizardRow>
    </WizardSection>
  );
}
