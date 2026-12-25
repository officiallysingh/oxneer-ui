'use client';

import { Plus } from 'lucide-react';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { useAuctionSetup, useOfferRulesScreen } from '../../../../_context';
import { offerRulesRowId } from '../../../../_hooks/useOfferRulesForm';
import {
  FIRST_CLOCK_RULE,
  clockMoveOf,
  clockRuleSummary,
  directionOfAuction,
} from '../../../../_lib/wizard/clock';
import {
  withRuleAdded,
  withRuleChanged,
  withRuleMoved,
  withoutRule,
} from '../../../../_lib/wizard/offer-rules';
import { endTimeFor, latestCloseFor } from '../../../../_lib/wizard/summary';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { WindowTrack } from '../../ui/WindowTrack';
import { WizardRow, WizardSection } from '../../ui/wizard-ui';
import type { PriceRulesSurroundings } from '../open/OpenPriceRules';
import { RuleCardFrame } from '../RuleCardFrame';
import { ClockRuleFields } from './ClockRuleFields';

/**
 * The clock rules of a clocked auction, as a part of the first save: an ordered list, the last
 * until the close. Each is said in the screen's own line, not in the platform's: its preview
 * reads the clock's format from the saved protocol, and none is saved yet (BF-20-27).
 */
export function ClockRules({ schedule, symbol }: PriceRulesSurroundings) {
  const setup = useAuctionSetup();
  const { form } = useOfferRulesScreen();
  const rules = useWatch({ control: form.control, name: 'clockRules' });
  const format = useWatch({ control: form.control, name: 'clockFormat' });
  const move = clockMoveOf(format, directionOfAuction(setup.auction));
  const problem = form.formState.errors.clockRules?.message;
  const lastIndex = rules.length - 1;

  const setRules = (next: PriceWindow[]) => {
    form.clearErrors('clockRules');
    form.setValue('clockRules', next, { shouldDirty: true });
  };

  return (
    <WizardSection
      title="Clock rules"
      hint="By how much the clock moves the price at each tick, and where it stops. The rules run one after another; the last runs until the close."
    >
      <WizardRow label="Timeline" description="Each rule against the offer period.">
        <WindowTrack
          className="mt-0"
          windows={rules}
          symbol={symbol}
          start={schedule.startTime}
          closing={endTimeFor(schedule)}
          latestClose={latestCloseFor(schedule)}
          softClose={false}
        />
      </WizardRow>
      <WizardRow
        id={offerRulesRowId('clockRules')}
        label="Rules"
        description="Each rule says how the clock moves while it runs."
      >
        <div className="space-y-2">
          {rules.map((rule, index) => (
            <RuleCardFrame
              key={rule.id}
              index={index}
              count={rules.length}
              summary={clockRuleSummary(rule, symbol, index === lastIndex, move)}
              onMove={(by) => setRules(withRuleMoved(rules, index, by))}
              onRemove={() => setRules(withoutRule(rules, rule.id))}
            >
              <ClockRuleFields
                rule={rule}
                label={`Rule ${index + 1}`}
                isLast={index === lastIndex}
                symbol={symbol}
                move={move}
                onChange={(change) => setRules(withRuleChanged(rules, rule.id, change))}
              />
            </RuleCardFrame>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setRules(withRuleAdded(rules, `clock-rule-${Date.now()}`, FIRST_CLOCK_RULE))
            }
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
