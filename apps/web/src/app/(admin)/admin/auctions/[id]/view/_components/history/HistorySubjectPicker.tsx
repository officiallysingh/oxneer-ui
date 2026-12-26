'use client';

import { useId } from 'react';
import {
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@oxneer/ui';

import type { HistorySubject } from '../../_lib/history-subjects';

const GROUPS = ['Item', 'Policies', 'Steps'] as const;

interface HistorySubjectPickerProps {
  subjects: readonly HistorySubject[];
  chosen: HistorySubject;
  onChoose: (key: string) => void;
}

/**
 * Whose history is shown. The auction keeps its own; each step, each policy and the item keep
 * theirs apart, so a changed step is found under the step.
 */
export function HistorySubjectPicker({ subjects, chosen, onChoose }: HistorySubjectPickerProps) {
  const id = useId();
  const ungrouped = subjects.filter((one) => one.group === null);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <Label htmlFor={id} className="shrink-0 text-[13px] text-muted-foreground">
        History of
      </Label>
      <Select value={chosen.key} onValueChange={onChoose}>
        <SelectTrigger id={id} className="w-full sm:w-80">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ungrouped.map((one) => (
            <SelectItem key={one.key} value={one.key}>
              {one.name}
            </SelectItem>
          ))}
          {GROUPS.map((group) => {
            const ofGroup = subjects.filter((one) => one.group === group);
            if (ofGroup.length === 0) return null;
            return (
              <SelectGroup key={group}>
                <SelectLabel>{group}</SelectLabel>
                {ofGroup.map((one) => (
                  <SelectItem key={one.key} value={one.key}>
                    {one.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
