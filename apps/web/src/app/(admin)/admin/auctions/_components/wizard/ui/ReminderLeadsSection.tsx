'use client';

import { Plus, X } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { MOST_REMINDER_LEADS } from '../../../_lib/wizard/reminder-leads';
import { secondsOf, timeWords } from '../../../_lib/wizard/rule-words';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { LengthFields } from './LengthFields';
import { WizardRow, WizardSection } from './wizard-ui';

/** What a new reminder starts as: the first of these the list does not have yet. */
const LEADS_TO_OFFER = ['PT24H', 'PT2H', 'PT1H', 'PT12H', 'PT48H', 'PT30M'];

function nextLeadFor(leads: readonly string[]): string {
  const taken = new Set(leads.map(secondsOf));
  return LEADS_TO_OFFER.find((lead) => !taken.has(secondsOf(lead))) ?? '';
}

/** The leads of an auction that can no longer be changed, said in words. */
function LeadsAsSaved({ leads }: { leads: readonly string[] }) {
  if (leads.length === 0) {
    return <p className="text-xs leading-snug text-muted-foreground">No reminders.</p>;
  }
  return (
    <ul className="space-y-1">
      {leads.map((lead) => (
        <li key={lead} className="text-xs leading-snug text-foreground">
          {timeWords(secondsOf(lead))} before each deadline
        </li>
      ))}
    </ul>
  );
}

function LeadsToChange({
  leads,
  problem,
  onChange,
}: {
  leads: readonly string[];
  problem: string | null;
  onChange: (leads: string[]) => void;
}) {
  const withLead = (at: number, lead: string) =>
    leads.map((before, index) => (index === at ? lead : before));
  const without = (at: number) => leads.filter((_, index) => index !== at);

  return (
    <div className="space-y-2">
      {leads.length === 0 && (
        <p className="text-xs leading-snug text-muted-foreground">No reminders.</p>
      )}
      {leads.map((lead, index) => (
        // The leads have no identity but their place in the list.
        <div key={index} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <LengthFields
            name={`Reminder ${index + 1}`}
            length={lead}
            onChange={(changed) => onChange(withLead(index, changed))}
          />
          {/* On a narrow screen the row's own description says it, and the button stays beside the fields. */}
          <span className="hidden text-xs text-muted-foreground sm:inline">
            before each deadline
          </span>
          <RuleIconButton
            label={`Remove reminder ${index + 1}`}
            onClick={() => onChange(without(index))}
          >
            <X className="h-4 w-4" aria-hidden />
          </RuleIconButton>
        </div>
      ))}
      <RowProblem message={problem} />
      {leads.length < MOST_REMINDER_LEADS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...leads, nextLeadFor(leads)])}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a reminder
        </Button>
      )}
    </div>
  );
}

/**
 * How long before each step's deadline those who still have the step to do are reminded. The
 * leads are a phase's own setting: sent with its first save, and changed by a save of its
 * screen afterwards.
 */
export function ReminderLeadsSection({
  rowId,
  hint,
  description,
  leads,
  problem,
  frozen,
  onChange,
}: {
  /** The row's anchor: a problem with the leads brings it into view. */
  rowId: string;
  /** When the leads are needed, said beside the title. */
  hint: string;
  /** Who is reminded. */
  description: string;
  leads: readonly string[];
  problem: string | null;
  /** The auction can no longer be changed: the leads are said in words. */
  frozen: boolean;
  onChange: (leads: string[]) => void;
}) {
  return (
    <WizardSection title="Reminders" hint={hint}>
      <WizardRow id={rowId} label="Reminders" description={description}>
        {frozen ? (
          <LeadsAsSaved leads={leads} />
        ) : (
          <LeadsToChange leads={leads} problem={problem} onChange={onChange} />
        )}
      </WizardRow>
    </WizardSection>
  );
}
