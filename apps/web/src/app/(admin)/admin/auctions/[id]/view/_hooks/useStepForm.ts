'use client';

import { useQuery } from '@tanstack/react-query';

import { definitionQueries } from '@/queries/definitions';

import type { StepDetail } from '../_lib/participant-detail';
import { participantQueries } from './participantQueries';

/**
 * A step's form as a participant answered it: the answers, then the form's definition at the
 * revision the answers were written with. `failed` is the read that failed, to say and to retry.
 */
export function useStepForm(auctionId: string, participantId: string, step: StepDetail) {
  const answers = useQuery(
    participantQueries.formAnswers(auctionId, participantId, step.stepId, step.updatedAt),
  );
  const form = answers.data;
  const definition = useQuery({
    ...definitionQueries.revision(form?.typeId ?? '', form?.revision ?? 0),
    enabled: form !== undefined,
  });

  return {
    form,
    definitions: definition.data ? (definition.data.properties ?? []) : undefined,
    failedAnswers: answers.isError ? answers : null,
    failedDefinition: definition.isError ? definition : null,
  };
}
