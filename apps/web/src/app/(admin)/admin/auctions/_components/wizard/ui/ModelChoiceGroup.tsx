'use client';

import type { ChoiceList } from '@oxneer/api';
import { Skeleton, cn } from '@oxneer/ui';

import { useChoices } from '../../../_hooks/useChoices';
import { ListNotRead } from './ListNotRead';
import { ChoiceCardGroup } from './wizard-ui';

/**
 * One choice among those a model list of the backend offers, as cards: the names, their order
 * and their words are the platform's, so a value the backend adds or drops needs no change here.
 */
export function ModelChoiceGroup({
  list,
  label,
  value,
  onChange,
  columns = 2,
  disabled = false,
  className,
}: {
  list: ChoiceList;
  /** Accessible name for the group, e.g. "Direction". */
  label: string;
  /** The chosen name, as a request sends it. */
  value: string;
  onChange: (name: string) => void;
  columns?: 2 | 3 | 4;
  /** The choice is made and can no longer change: the others are shown, not offered. */
  disabled?: boolean;
  className?: string;
}) {
  const { choices, isPending, failed, readAgain } = useChoices(list);

  if (failed) return <ListNotRead what={`The choices for "${label}"`} onReadAgain={readAgain} />;

  if (isPending) {
    return (
      <div
        data-slot="model-choice-skeleton"
        aria-busy="true"
        aria-label={`Loading the choices for ${label}`}
        className={cn('grid gap-2 sm:grid-cols-2', className)}
      >
        <Skeleton className="h-10 rounded-md" />
        <Skeleton className="h-10 rounded-md" />
      </div>
    );
  }

  return (
    <ChoiceCardGroup<string>
      label={label}
      columns={columns}
      className={className}
      value={value}
      onChange={onChange}
      options={choices.map((choice) => ({
        value: choice.name,
        title: choice.label,
        disabled: disabled && choice.name !== value,
      }))}
    />
  );
}
