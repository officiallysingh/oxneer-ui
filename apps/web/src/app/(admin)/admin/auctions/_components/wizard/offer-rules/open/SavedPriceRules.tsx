'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import { usePriceRuleChanges } from '../../../../_hooks/usePriceRuleChanges';
import { priceRuleSummary } from '../../../../_lib/wizard/offer-rules';
import { clockMoveOfAuction, type ClockMove } from '../../../../_lib/wizard/clock';
import {
  NEW_SAVED_RULE,
  placesForNewRule,
  savedRuleSummary,
} from '../../../../_lib/wizard/saved-price-rules';
import { endTimeFor, latestCloseFor } from '../../../../_lib/wizard/summary';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { WindowTrack } from '../../ui/WindowTrack';
import { MutedNote, WizardRow, WizardSection } from '../../ui/wizard-ui';
import type { PriceRulesSurroundings } from './OpenPriceRules';
import { RuleIconButton } from '../RuleCardFrame';
import { SavedRuleEditor } from './SavedRuleEditor';

/** What is open: one saved rule being changed, or a new one being added. One at a time. */
type OpenEditor = { kind: 'change'; ruleId: string } | { kind: 'add' } | null;

/** The saved rules as a list alone: of a published auction, or while they are not read back yet. */
function RuleList({
  rules,
  symbol,
  label,
  move,
}: {
  rules: PriceWindow[];
  symbol: string;
  /** "Price rules", or "Clock rules". */
  label: string;
  move: ClockMove;
}) {
  const lastIndex = rules.length - 1;
  return (
    <ol aria-label={label} className="divide-y divide-border rounded-md border border-border">
      {rules.map((rule, index) => (
        <li key={rule.id} className="flex flex-wrap items-baseline gap-x-3 px-3 py-2 text-sm">
          <span className="text-xs font-semibold text-muted-foreground">Rule {index + 1}</span>
          <span className="text-foreground">
            {savedRuleSummary(rule, symbol, index === lastIndex, move)}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The saved rules of an auction that can still be set up: each changed, added and deleted on its own. */
function ChangeableRules({
  rules,
  symbol,
  progressionId,
}: {
  rules: PriceWindow[];
  symbol: string;
  progressionId: string;
}) {
  const setup = useAuctionSetup();
  const changes = usePriceRuleChanges(setup, progressionId);
  const [open, setOpen] = useState<OpenEditor>(null);
  const [deleting, setDeleting] = useState<PriceWindow | null>(null);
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
    await changes.remove(rule.id);
  }

  return (
    <div className="space-y-2">
      <ol
        aria-label="Price rules"
        className="divide-y divide-border rounded-md border border-border"
      >
        {rules.map((rule, index) => {
          const number = index + 1;
          const isLast = index === lastIndex;
          const isOpen = open?.kind === 'change' && open.ruleId === rule.id;
          return (
            <li key={rule.id}>
              {isOpen ? (
                <SavedRuleEditor
                  label={`Rule ${number}`}
                  rule={rule}
                  isLast={isLast}
                  symbol={symbol}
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
                  <span className="min-w-0 flex-1 text-foreground">
                    {priceRuleSummary(rule, symbol, isLast)}
                  </span>
                  <div className="flex items-center">
                    <RuleIconButton
                      label={`Edit rule ${number}`}
                      disabled={changes.busy}
                      onClick={() => setOpen({ kind: 'change', ruleId: rule.id })}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </RuleIconButton>
                    <RuleIconButton
                      label={`Delete rule ${number}`}
                      disabled={changes.busy || isOnlyRule}
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </RuleIconButton>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {isOnlyRule && (
        <p className="text-[11px] text-muted-foreground">
          An open auction needs a price rule: the only one can be changed, not deleted.
        </p>
      )}

      {open?.kind === 'add' ? (
        <div className="rounded-md border border-border">
          <SavedRuleEditor
            label="New rule"
            rule={NEW_SAVED_RULE}
            isLast={false}
            symbol={symbol}
            places={placesForNewRule(rules.length)}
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
        description={deleting ? whatDeletingDoes(deleting, rules, symbol) : undefined}
        confirmLabel="Delete rule"
        onConfirm={() => deleting && void deleteRule(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

/** What the question says before a rule is deleted: the rule, and what becomes of the others. */
function whatDeletingDoes(rule: PriceWindow, rules: PriceWindow[], symbol: string): string {
  const index = rules.findIndex((one) => one.id === rule.id);
  const isLast = index === rules.length - 1;
  const after = isLast
    ? `Rule ${index} then runs until the close.`
    : 'The rules after it move up one place.';
  return `${priceRuleSummary(rule, symbol, isLast)}. ${after}`;
}

/**
 * The price rules an open auction has saved, in the order they run. Until it is published each
 * is changed on its own, a new one is added before the last, and one is deleted.
 */
export function SavedPriceRules({ schedule, symbol }: PriceRulesSurroundings) {
  const setup = useAuctionSetup();
  const { form, savedRules, progressionId } = useOfferRulesScreen();
  // A clock's rules are its own kind, shown in their own row.
  const isClock = savedRules.some((rule) => rule.type === 'CLOCK');
  const title = isClock ? 'Clock rules' : 'Price rules';
  const row = isClock ? 'clockRules' : 'rules';
  const problem = form.formState.errors[row]?.message;
  // A saved clock rule is changed on its own from T20-12b on.
  const canChange = progressionId !== null && !setup.frozen && !isClock;

  return (
    <WizardSection title={title} hint="As they are saved, in the order they run.">
      <WizardRow id={offerRulesRowId(row)} label="Rules">
        {savedRules.length === 0 ? (
          <MutedNote>No price rules are saved.</MutedNote>
        ) : (
          <div className="space-y-3">
            <WindowTrack
              className="mt-0"
              windows={savedRules}
              symbol={symbol}
              start={schedule.startTime}
              closing={endTimeFor(schedule)}
              latestClose={latestCloseFor(schedule)}
              softClose={!isClock && schedule.softCloseEnabled}
            />
            {canChange ? (
              <ChangeableRules rules={savedRules} symbol={symbol} progressionId={progressionId} />
            ) : (
              <RuleList
                rules={savedRules}
                symbol={symbol}
                label={title}
                move={clockMoveOfAuction(setup.auction)}
              />
            )}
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
