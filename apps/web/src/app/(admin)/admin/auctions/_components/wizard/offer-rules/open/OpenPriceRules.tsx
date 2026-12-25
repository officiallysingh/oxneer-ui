'use client';

import { Plus } from 'lucide-react';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import {
  withRuleAdded,
  withRuleChanged,
  withRuleMoved,
  withoutRule,
} from '../../../../_lib/wizard/offer-rules';
import { endTimeFor, latestCloseFor } from '../../../../_lib/wizard/summary';
import type { PriceWindow, ScheduleState } from '../../../../_lib/wizard/types';
import { WindowTrack } from '../../ui/WindowTrack';
import { WizardRow, WizardSection } from '../../ui/wizard-ui';
import { WindowEditor, windowMinutes } from './PriceWindowEditor';

export interface PriceRulesSurroundings {
  /** The schedule as the wizard holds it: the rules are drawn against the offer period. */
  schedule: ScheduleState;
  direction: 'FORWARD' | 'REVERSE';
  openingPrice: string;
  currencyUnit: string;
  symbol: string;
}

/** The price rules of an open auction, as a part of the first save: an ordered list, the last until the close. */
export function OpenPriceRules({
  schedule,
  direction,
  openingPrice,
  currencyUnit,
  symbol,
}: PriceRulesSurroundings) {
  const { form } = useOfferRulesScreen();
  const rules = useWatch({ control: form.control, name: 'rules' });
  const problem = form.formState.errors.rules?.message;

  const setRules = (next: PriceWindow[]) => {
    form.clearErrors('rules');
    form.setValue('rules', next, { shouldDirty: true });
  };
  // Each rule starts when the ones before it have run.
  const startMinutes = rules.map((_, index) =>
    rules.slice(0, index).reduce((total, rule) => total + windowMinutes(rule), 0),
  );

  return (
    <WizardSection
      title="Price rules"
      hint="By how much the next offer must beat the standing price. The rules run one after another; the last runs until the close."
    >
      <WizardRow label="Timeline" description="Each rule against the offer period.">
        <WindowTrack
          className="mt-0"
          windows={rules}
          symbol={symbol}
          start={schedule.startTime}
          closing={endTimeFor(schedule)}
          latestClose={latestCloseFor(schedule)}
          softClose={schedule.softCloseEnabled}
        />
      </WizardRow>
      <WizardRow
        id={offerRulesRowId('rules')}
        label="Rules"
        description="Each rule says how the price may move while it runs."
      >
        <div className="space-y-2">
          {rules.map((rule, index) => (
            <WindowEditor
              key={rule.id}
              window={rule}
              index={index}
              count={rules.length}
              startMinute={startMinutes[index] ?? 0}
              start={schedule.startTime}
              clock={false}
              forward={direction === 'FORWARD'}
              symbol={symbol}
              currencyUnit={currencyUnit}
              openingPrice={openingPrice}
              softClose={schedule.softCloseEnabled}
              onChange={(change) => setRules(withRuleChanged(rules, rule.id, change))}
              onMove={(by) => setRules(withRuleMoved(rules, index, by))}
              onRemove={() => setRules(withoutRule(rules, rule.id))}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRules(withRuleAdded(rules, `rule-${Date.now()}`))}
            className="h-8 gap-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Add a rule
          </Button>
          {problem && (
            <p role="alert" className="text-[11px] text-destructive">
              {problem}
            </p>
          )}
        </div>
      </WizardRow>
    </WizardSection>
  );
}
