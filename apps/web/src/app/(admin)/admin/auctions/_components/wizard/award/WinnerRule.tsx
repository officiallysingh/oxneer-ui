'use client';

import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Input } from '@oxneer/ui';

import { useAuctionSetup } from '../../../_context';
import { useWinnerRuleChanges } from '../../../_hooks/useAwardPolicyChanges';
import type { ChangeOutcome } from '../../../_hooks/useSetupChange';
import {
  SECOND_PRICE_NOT_YET,
  savedWinnerRuleOf,
  winnerRuleNameProblemOf,
  winnerRuleWords,
} from '../../../_lib/wizard/award';
import { directionOfAuction } from '../../../_lib/wizard/clock';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { InlineEditor, SavedLineText } from '../ui/InlineEditor';
import { Field, MutedNote, WizardRow } from '../ui/wizard-ui';

/** The rule's name edited on its own. */
function NameEditor({
  start,
  busy,
  onSave,
  onCancel,
}: {
  start: string;
  busy: boolean;
  onSave: (name: string) => Promise<ChangeOutcome>;
  onCancel: () => void;
}) {
  const id = useId();
  const [name, setName] = useState(start);
  const [nameProblem, setNameProblem] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);

  async function save() {
    const ownProblem = winnerRuleNameProblemOf(name);
    if (ownProblem) return setNameProblem(ownProblem);
    const outcome = await onSave(name);
    if (!outcome.saved) setRefusal(outcome.problem);
  }

  return (
    <InlineEditor
      label="Winner rule’s name"
      saveLabel="Save name"
      busy={busy}
      problem={refusal}
      onSave={() => void save()}
      onCancel={onCancel}
    >
      <Field label="Name" htmlFor={id} error={nameProblem ?? undefined}>
        <Input
          id={id}
          value={name}
          onChange={(event) => {
            setNameProblem(null);
            setRefusal(null);
            setName(event.target.value);
          }}
          className="h-9"
        />
      </Field>
    </InlineEditor>
  );
}

/**
 * Who wins and at which price: the platform's one rule, shown and not chosen. Only its name is
 * the auctioneer's, until the auction is published.
 */
export function WinnerRule() {
  const setup = useAuctionSetup();
  const saved = savedWinnerRuleOf(setup.auction);
  const changes = useWinnerRuleChanges(setup);
  const [isEditing, setIsEditing] = useState(false);
  const canChange = !setup.frozen;

  async function rename(name: string): Promise<ChangeOutcome> {
    if (!saved) return { saved: false, problem: null };
    const outcome = await changes.change(saved.id, { saved, name });
    if (outcome.saved) setIsEditing(false);
    return outcome;
  }

  function nameOfRule(name: string) {
    if (isEditing && canChange) {
      return (
        <NameEditor
          start={name}
          busy={changes.busy}
          onSave={rename}
          onCancel={() => setIsEditing(false)}
        />
      );
    }
    return (
      <div className="flex min-w-0 items-center gap-x-2 text-xs">
        <span className="shrink-0 text-muted-foreground">Name</span>
        <span className="min-w-0 truncate text-foreground" title={name}>
          {name}
        </span>
        {canChange && (
          <RuleIconButton label="Edit the winner rule’s name" onClick={() => setIsEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden />
          </RuleIconButton>
        )}
      </div>
    );
  }

  return (
    <WizardRow label="Winner rule" description="Every auction has it. It is not chosen.">
      <div className="space-y-2">
        <div className="text-xs leading-snug text-foreground">
          {/* Saved, the rule is said in the platform's line; an auction always has it saved. */}
          {saved ? (
            <SavedLineText id={saved.id} />
          ) : (
            winnerRuleWords(directionOfAuction(setup.auction))
          )}
        </div>
        {saved && nameOfRule(saved.name)}
        <MutedNote>{SECOND_PRICE_NOT_YET}</MutedNote>
      </div>
    </WizardRow>
  );
}
