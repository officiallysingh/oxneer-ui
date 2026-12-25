'use client';

import type { EntryCloseType, EntryCloseTypeName } from '@oxneer/api';
import { labelOf, nameOf } from '@oxneer/api';
import {
  cn,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@oxneer/ui';

import { FormField } from '@/components/common/admin/FormField';

import type { EntryCloseAnswer, LeadUnit } from '../../../_lib/publish';

const LEAD_UNITS: { value: LeadUnit; label: string }[] = [
  { value: 'minutes', label: 'minutes' },
  { value: 'hours', label: 'hours' },
];

interface EntryCloseQuestionProps {
  /** The three answers, each with the platform's sentence. */
  types: EntryCloseType[];
  answer: EntryCloseAnswer;
  onAnswer: (change: Partial<EntryCloseAnswer>) => void;
  leadProblem: string | null;
  disabled: boolean;
}

/**
 * "Until when can people enter?", asked before an auction is published where its rules leave
 * the choice open. Nothing is chosen at first: there is no default, the auctioneer decides.
 */
export function EntryCloseQuestion({
  types,
  answer,
  onAnswer,
  leadProblem,
  disabled,
}: EntryCloseQuestionProps) {
  return (
    <fieldset data-slot="entry-close-question" className="space-y-2" disabled={disabled}>
      <legend className="text-sm font-medium">
        Until when can people enter?
        <span className="ml-0.5 text-destructive" aria-hidden>
          *
        </span>
      </legend>
      <RadioGroup
        value={answer.type ?? ''}
        onValueChange={(type) => onAnswer({ type: type as EntryCloseTypeName })}
        aria-label="Until when can people enter?"
        aria-required
        className="gap-2"
      >
        {types.map((type) => {
          const name = nameOf(type);
          const inputId = `entry-close-${name}`;
          const isChosen = answer.type === name;
          return (
            <div
              key={name}
              className={cn(
                'rounded-md border p-3',
                isChosen ? 'border-primary bg-primary/5' : 'border-border',
              )}
            >
              <Label
                htmlFor={inputId}
                className="flex cursor-pointer items-start gap-2.5 font-normal leading-normal"
              >
                <RadioGroupItem id={inputId} value={name} className="mt-0.5" />
                <span className="flex-1">{labelOf(type)}</span>
              </Label>
              {isChosen && name === 'BEFORE_CLOSE' && (
                // The number takes the width that is left: the platform's refusal is a sentence.
                <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 pl-6">
                  <div>
                    <FormField
                      id="entry-close-lead"
                      label="Time before the close"
                      value={answer.leadAmount}
                      onChange={(leadAmount) => onAnswer({ leadAmount })}
                      inputMode="numeric"
                      required
                      error={leadProblem ?? undefined}
                      disabled={disabled}
                      inputClassName="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="entry-close-lead-unit">Unit</Label>
                    <Select
                      value={answer.leadUnit}
                      onValueChange={(leadUnit) => onAnswer({ leadUnit: leadUnit as LeadUnit })}
                      disabled={disabled}
                    >
                      <SelectTrigger id="entry-close-lead-unit" className="w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LEAD_UNITS.map((unit) => (
                          <SelectItem key={unit.value} value={unit.value}>
                            {unit.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </RadioGroup>
      <p className="text-xs text-muted-foreground">
        People who enter after the start can only do the steps that have no deadline.
      </p>
    </fieldset>
  );
}
