'use client';

import type { Choice, ChoiceList } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { modelQueries } from './modelQueries';

const NONE: Choice[] = [];

export interface Choices {
  /** What the backend offers, in its order: the name to send and the platform's label. */
  choices: Choice[];
  /** The platform's label of a name, or the name itself while the list is not read. */
  labelOf: (name: string) => string;
  isPending: boolean;
  /** The list could not be read: the screen says so and offers `readAgain`. */
  failed: boolean;
  readAgain: () => void;
}

/** One model list of the backend, read once for the session: `useChoices('offerVisibilities')`. */
export function useChoices(list: ChoiceList): Choices {
  const read = useQuery(modelQueries.choices(list));
  const choices = read.data ?? NONE;

  return {
    choices,
    labelOf: (name) => choices.find((choice) => choice.name === name)?.label ?? name,
    isPending: read.isLoading,
    failed: read.isError,
    readAgain: () => void read.refetch(),
  };
}
