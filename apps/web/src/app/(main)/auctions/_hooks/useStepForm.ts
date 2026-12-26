'use client';

import { useMemo } from 'react';
import { filesOfOwnStep, type FilePlace, type PropertyDefinition } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { initialValuesOf, type PropertyValues } from '@/lib/attributes/form-values';
import { definitionQueries } from '@/queries/definitions';

import type { ChecklistStep } from '../_lib/step-checklist';
import { formOf } from '../_lib/step-form';
import { publicAuctionQueries } from './publicAuctionQueries';
import { useReader } from './useReader';

export type StepFormRead =
  | { kind: 'LOADING' }
  | { kind: 'PROBLEM'; problem: unknown; readAgain: () => void }
  | {
      kind: 'READY';
      /** The form's fields, at the revision the answers belong to. */
      properties: PropertyDefinition[];
      /** What the form starts with: the answers given so far, else the form's own defaults. */
      values: PropertyValues;
      /** Whether anything was answered before, by the person or by the auctioneer for them. */
      isAnswered: boolean;
      /** Where the files of the step's `FILE` fields are kept; null for someone who only reads. */
      filePlace: FilePlace | null;
    };

const NO_VALUES: PropertyValues = {};

/**
 * The form of a form step and the person's answers to it. Someone who takes part reads both from
 * their own step (the answers name the form's revision); anyone else reads the fields alone, by
 * the revision the step names, which needs no sign-in.
 */
export function useStepForm(auctionId: string, entry: ChecklistStep): StepFormRead {
  const { reader, isKnown } = useReader();
  const stepId = entry.step.id ?? '';
  const takesPart = entry.state !== null;

  const own = useQuery({
    ...publicAuctionQueries.stepForm(auctionId, stepId, reader),
    enabled: takesPart && isKnown && stepId !== '',
  });
  const form = takesPart ? (own.data ?? null) : formOf(entry.step);
  const definition = useQuery({
    ...definitionQueries.revision(form?.typeId ?? '', form?.revision ?? 0),
    enabled: form !== null,
  });

  const filePlace = useMemo(
    () => (takesPart && stepId ? filesOfOwnStep(auctionId, stepId) : null),
    [auctionId, stepId, takesPart],
  );
  const saved = takesPart ? own.data?.values : undefined;
  const properties = definition.data?.properties;
  const isAnswered = saved !== undefined && saved !== null && Object.keys(saved).length > 0;
  const values = useMemo(() => {
    if (!properties) return NO_VALUES;
    return isAnswered ? (saved as PropertyValues) : initialValuesOf(properties);
  }, [properties, saved, isAnswered]);

  const failed = takesPart && own.isError ? own : definition.isError ? definition : null;
  if (failed)
    return { kind: 'PROBLEM', problem: failed.error, readAgain: () => void failed.refetch() };
  if (!properties) return { kind: 'LOADING' };
  return { kind: 'READY', properties, values, isAnswered, filePlace };
}
