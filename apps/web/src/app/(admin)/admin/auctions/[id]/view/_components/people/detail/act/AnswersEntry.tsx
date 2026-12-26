'use client';

import { useState } from 'react';
import { filesOfParticipantStep, type PropertyDefinition } from '@oxneer/api';

import { AttrForm, AttrFormSkeleton } from '@/components/common/attributes/AttrForm';
import { initialValuesOf, type PropertyValues } from '@/lib/attributes/form-values';

import { useReadStepFilesAgain } from '../../../../_hooks/useStepFiles';
import { useStepForm } from '../../../../_hooks/useStepForm';
import { formEntryOf } from '../../../../_lib/act-for-participant';
import { PartProblemNote } from '../PartProblemNote';
import { refusedOf, type EntryProps } from './entry-props';
import { EntryDialog } from './EntryDialog';

/**
 * A step's form, answered in the participant's place: the questions of the form at the revision
 * the step asks for, with what was answered before.
 */
export function AnswersEntry(props: EntryProps) {
  const { auction, asked, words, acting } = props;
  const { participant, step } = asked;
  const { form, definitions, failedAnswers, failedDefinition } = useStepForm(
    auction.id ?? '',
    participant.id ?? '',
    step,
  );

  if (form && definitions) {
    return <AnswersFields {...props} definitions={definitions} answered={form.values ?? {}} />;
  }

  const failed = failedAnswers ?? failedDefinition;
  return (
    <EntryDialog
      words={words}
      said={null}
      isSaving={false}
      canSave={false}
      onClose={acting.close}
      onSave={() => undefined}
    >
      {failed ? (
        <PartProblemNote
          problem={failed.error}
          what="form’s questions"
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <AttrFormSkeleton />
      )}
    </EntryDialog>
  );
}

interface AnswersFieldsProps extends EntryProps {
  definitions: PropertyDefinition[];
  /** What the form holds so far; empty before the first answer. */
  answered: PropertyValues;
}

function AnswersFields({
  auction,
  asked,
  words,
  acting,
  definitions,
  answered,
}: AnswersFieldsProps) {
  const { participant, step } = asked;
  const [values, setValues] = useState<PropertyValues>(() => ({
    ...initialValuesOf(definitions),
    ...answered,
  }));
  const refused = refusedOf(acting);
  const readCardAgain = useReadStepFilesAgain(auction.id ?? '', participant.id ?? '', step.stepId);
  // A file field uploads at once: a file added here stays on the step when the dialog is left
  // without saving, and the step's card shows it as not submitted.
  const leave = () => {
    readCardAgain();
    acting.close();
  };

  return (
    <EntryDialog
      words={words}
      said={refused.said}
      isSaving={acting.isSaving}
      canSave
      onClose={leave}
      onSave={() => void acting.save(formEntryOf(step, definitions, values))}
    >
      <AttrForm
        definitions={definitions}
        values={values}
        onChange={setValues}
        errors={refused.fields}
        filePlace={filesOfParticipantStep(auction.id ?? '', participant.id ?? '', step.stepId)}
        disabled={acting.isSaving}
      />
    </EntryDialog>
  );
}
