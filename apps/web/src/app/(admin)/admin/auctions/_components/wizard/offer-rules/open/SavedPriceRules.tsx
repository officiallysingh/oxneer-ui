'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import { usePriceRuleChanges } from '../../../../_hooks/usePriceRuleChanges';
import { useSavedLine } from '../../../../_hooks/useSavedLine';
import { withSavedLine } from '../../../../_lib/wizard/saved-lines';
import { clockMoveOfAuction } from '../../../../_lib/wizard/clock';
import {
  NEW_SAVED_CLOCK_RULE,
  NEW_SAVED_RULE,
  placesForNewRule,
  withRuleAt,
  withRuleReplaced,
} from '../../../../_lib/wizard/saved-price-rules';
import { endTimeFor, latestCloseFor } from '../../../../_lib/wizard/summary';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { WindowTrack } from '../../ui/WindowTrack';
import { MutedNote, WizardRow, WizardSection } from '../../ui/wizard-ui';
import { DoesNotApply, RowProblem } from '../DoesNotApply';
import { RuleIconButton } from '../RuleCardFrame';
import { FirstPriceRule } from './FirstPriceRule';
import { LeftoverPriceRules } from './LeftoverPriceRules';
import { SavedLineText } from '../../ui/InlineEditor';
import type { PriceRulesSurroundings } from './OpenPriceRules';
import { SavedRuleEditor } from './SavedRuleEditor';
import { SavedRuleList, listLabelOf, type RulesSurroundings } from './SavedRuleList';

/** A rule of the other mechanism stays after a change of the mechanism, and no longer applies. */
const appliesTo = (rule: PriceWindow, isClocked: boolean): boolean =>
  (rule.type === 'CLOCK') === isClocked;

/** What is open: one saved rule being changed, or a new one being added. One at a time. */
type OpenEditor = { kind: 'change'; ruleId: string } | { kind: 'add' } | null;

/** The saved rules of an auction that can still be set up: each changed, added and deleted on its own. */
function ChangeableRules({
  rules,
  progressionId,
  ...surroundings
}: RulesSurroundings & { rules: PriceWindow[]; progressionId: string }) {
  const { symbol, isClocked, move } = surroundings;
  const setup = useAuctionSetup();
  const changes = usePriceRuleChanges(setup, progressionId, rules);
  const [open, setOpen] = useState<OpenEditor>(null);
  const [deleting, setDeleting] = useState<PriceWindow | null>(null);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);
  const lineOfDeleting = useSavedLine(deleting?.id).line;
  const lastIndex = rules.length - 1;
  const numberOf = (rule: PriceWindow) => rules.findIndex((one) => one.id === rule.id) + 1;
  const isOnlyRule = rules.length === 1;

  async function closeWhenSaved<Outcome extends { saved: boolean }>(
    change: Promise<Outcome>,
  ): Promise<Outcome> {
    const outcome = await change;
    if (outcome.saved) setOpen(null);
    return outcome;
  }

  async function deleteRule(rule: PriceWindow) {
    setDeleting(null);
    setDeleteProblem(null);
    const outcome = await changes.remove(rule.id);
    if (!outcome.saved) setDeleteProblem(outcome.problem);
  }

  return (
    <div className="space-y-2">
      <ol
        aria-label={listLabelOf(isClocked)}
        className="divide-y divide-border rounded-md border border-border"
      >
        {rules.map((rule, index) => {
          const number = index + 1;
          const isLast = index === lastIndex;
          const applies = appliesTo(rule, isClocked);
          const isOpen = open?.kind === 'change' && open.ruleId === rule.id;
          return (
            <li key={rule.id}>
              {isOpen ? (
                <SavedRuleEditor
                  label={`Rule ${number}`}
                  rule={rule}
                  isLast={isLast}
                  symbol={symbol}
                  move={move}
                  amongRules={(changed) => withRuleReplaced(rules, rule.id, changed)}
                  saveLabel="Save rule"
                  busy={changes.busy}
                  onSave={(changed) =>
                    closeWhenSaved(changes.change(rule.id, changed, number, isLast))
                  }
                  onCancel={() => setOpen(null)}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm">
                  <span className="text-xs font-semibold text-muted-foreground">Rule {number}</span>
                  <div className="min-w-0 flex-1 text-foreground">
                    <SavedLineText id={rule.id} />
                  </div>
                  <div className="flex items-center">
                    {/* A rule that no longer applies is deleted, not changed. */}
                    {applies && (
                      <RuleIconButton
                        label={`Edit rule ${number}`}
                        disabled={changes.busy}
                        onClick={() => setOpen({ kind: 'change', ruleId: rule.id })}
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                      </RuleIconButton>
                    )}
                    <RuleIconButton
                      label={`Delete rule ${number}`}
                      disabled={changes.busy || isOnlyRule}
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </RuleIconButton>
                  </div>
                  {!applies && <DoesNotApply mechanism={isClocked ? 'CLOCKED' : 'OPEN'} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <RowProblem message={deleteProblem} />

      {isOnlyRule && (
        <p className="text-[11px] text-muted-foreground">
          {whyTheOnlyRuleStays(rules[0]!, isClocked)}
        </p>
      )}

      {open?.kind === 'add' ? (
        <div className="rounded-md border border-border">
          <SavedRuleEditor
            label="New rule"
            rule={isClocked ? NEW_SAVED_CLOCK_RULE : NEW_SAVED_RULE}
            isLast={false}
            symbol={symbol}
            move={move}
            places={placesForNewRule(rules.length)}
            amongRules={(added, order) => withRuleAt(rules, added, order ?? rules.length)}
            saveLabel="Add rule"
            busy={changes.busy}
            onSave={(added, order) => closeWhenSaved(changes.add(added, order ?? rules.length))}
            onCancel={() => setOpen(null)}
          />
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={changes.busy}
          onClick={() => setOpen({ kind: 'add' })}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a rule
        </Button>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? `Delete rule ${numberOf(deleting)}?` : undefined}
        description={deleting ? whatDeletingDoes(deleting, rules, lineOfDeleting) : undefined}
        confirmLabel="Delete rule"
        onConfirm={() => deleting && void deleteRule(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

/** Why the one rule left has no Delete: the auction needs one, of its own mechanism. */
function whyTheOnlyRuleStays(rule: PriceWindow, isClocked: boolean): string {
  if (!appliesTo(rule, isClocked)) {
    return 'It is the only rule, so it cannot be deleted yet: add a rule first, then delete this one.';
  }
  const needs = isClocked
    ? 'A clocked auction needs a clock rule'
    : 'An open auction needs a price rule';
  return `${needs}: the only one can be changed, not deleted.`;
}

/** What the question says before a rule is deleted: the rule, and what becomes of the others. */
function whatDeletingDoes(rule: PriceWindow, rules: PriceWindow[], line: string | null): string {
  const index = rules.findIndex((one) => one.id === rule.id);
  const isLast = index === rules.length - 1;
  const after = isLast
    ? `Rule ${index} then runs until the close.`
    : 'The rules after it move up one place.';
  return withSavedLine(line, after);
}

/**
 * The price rules an auction has saved, in the order they run. Until it is published each is
 * changed on its own, a new one is added before the last, and one is deleted. After a change of
 * the mechanism an open or a clocked auction may hold none yet, and a sealed one rules that no
 * longer apply.
 */
export function SavedPriceRules({ schedule, symbol }: PriceRulesSurroundings) {
  const setup = useAuctionSetup();
  const { form, savedMechanism, savedRules, progressionId } = useOfferRulesScreen();
  const isSealed = savedMechanism === 'SEALED';
  const isClocked = savedMechanism === 'CLOCKED';
  const row = isClocked ? 'clockRules' : 'rules';
  const problem = form.formState.errors[row]?.message;
  const canChange = !setup.frozen;
  const surroundings = { symbol, isClocked, move: clockMoveOfAuction(setup.auction) };

  function rulesAsTheyAreChanged() {
    if (isSealed) {
      return (
        <LeftoverPriceRules
          rules={savedRules}
          progressionId={canChange ? progressionId : null}
          {...surroundings}
        />
      );
    }
    if (canChange && progressionId !== null) {
      return <ChangeableRules rules={savedRules} progressionId={progressionId} {...surroundings} />;
    }
    return <SavedRuleList rules={savedRules} isClocked={isClocked} />;
  }

  function noRules() {
    // An auction that was sealed before holds none: its first rule is added here.
    if (canChange && !isSealed) return <FirstPriceRule {...surroundings} />;
    return <MutedNote>No price rules are saved.</MutedNote>;
  }

  return (
    <WizardSection title={listLabelOf(isClocked)} hint="As they are saved, in the order they run.">
      <WizardRow id={offerRulesRowId(row)} label="Rules">
        {savedRules.length === 0 ? (
          noRules()
        ) : (
          <div className="space-y-3">
            <WindowTrack
              className="mt-0"
              windows={savedRules}
              symbol={symbol}
              start={schedule.startTime}
              closing={endTimeFor(schedule)}
              latestClose={latestCloseFor(schedule)}
              softClose={!isClocked && schedule.softCloseEnabled}
            />
            {rulesAsTheyAreChanged()}
          </div>
        )}
        {problem && (
          <p role="alert" className="mt-1.5 text-[11px] text-destructive">
            {problem}
          </p>
        )}
      </WizardRow>
    </WizardSection>
  );
}
