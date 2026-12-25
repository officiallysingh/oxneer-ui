'use client';

import { useOfferRulesScreen } from '../../../_context';
import { offerRulesRowId } from '../../../_hooks/useOfferRulesForm';
import { endTimeFor, latestCloseFor, windowSummary } from '../../../_lib/wizard/summary';
import { WindowTrack } from '../ui/WindowTrack';
import { MutedNote, WizardRow, WizardSection } from '../ui/wizard-ui';
import type { PriceRulesSurroundings } from './open/OpenPriceRules';
import { lengthLabel, windowMinutes } from './open/PriceWindowEditor';

/** The price rules an auction has saved, in the order they run. */
export function SavedPriceRules({
  schedule,
  symbol,
}: Pick<PriceRulesSurroundings, 'schedule' | 'symbol'>) {
  const { form, savedRules } = useOfferRulesScreen();
  const problem = form.formState.errors.rules?.message;
  const lastIndex = savedRules.length - 1;

  return (
    <WizardSection title="Price rules" hint="As they are saved, in the order they run.">
      <WizardRow id={offerRulesRowId('rules')} label="Rules">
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
              softClose={schedule.softCloseEnabled}
            />
            <ol
              aria-label="Price rules"
              className="divide-y divide-border rounded-md border border-border"
            >
              {savedRules.map((rule, index) => (
                <li
                  key={rule.id}
                  className="flex flex-wrap items-baseline gap-x-3 px-3 py-2 text-sm"
                >
                  <span className="text-xs font-semibold text-muted-foreground">
                    Rule {index + 1}
                  </span>
                  <span className="font-medium text-foreground">{windowSummary(rule, symbol)}</span>
                  <span className="text-xs text-muted-foreground">
                    {index === lastIndex
                      ? 'until the close'
                      : `for ${lengthLabel(windowMinutes(rule))}`}
                  </span>
                </li>
              ))}
            </ol>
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
