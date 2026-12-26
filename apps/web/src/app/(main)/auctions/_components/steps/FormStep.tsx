'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { isApiProblem } from '@oxneer/api';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { AttrForm, AttrFormSkeleton } from '@/components/common/attributes/AttrForm';
import { AttrValues } from '@/components/common/attributes/AttrValues';
import { propertyErrorsOf, type PropertyValues } from '@/lib/attributes/form-values';

import { useStepForm, type StepFormRead } from '../../_hooks/useStepForm';
import type { ChecklistStep } from '../../_lib/step-checklist';
import { answersToSend, askedOf } from '../../_lib/step-form';
import { NotRead } from '../NotRead';
import { formIdOf } from './form-id';
import { bringIntoView, StepNote } from './StepNotes';
import { StepSendButton } from './StepSendButton';

interface FormStepProps {
  auctionId: string;
  entry: ChecklistStep;
  /** What the person typed and has not sent yet, or undefined when they typed nothing. */
  draft: PropertyValues | undefined;
  onDraft: (values: PropertyValues) => void;
  /** The answers as the backend takes them. */
  onSubmit: (answers: PropertyValues) => void;
  isSending: boolean;
  /** Why the backend refused the last send: its violations are shown at their fields. */
  problem: unknown;
}

/**
 * A form step: a participation form or a custom form. Someone who takes part fills it and sends
 * it, or changes what they sent; once the step is closed they read their answers. Anyone else
 * reads what the form asks.
 */
export function FormStep(props: FormStepProps) {
  const { auctionId, entry } = props;
  const form = useStepForm(auctionId, entry);

  if (form.kind === 'LOADING') return <AttrFormSkeleton />;
  if (form.kind === 'PROBLEM') {
    return (
      <NotRead slot="step-form-problem" onRetry={form.readAgain}>
        The form could not be read.
      </NotRead>
    );
  }
  if (entry.state === null) return <AskedFields form={form} />;
  if (entry.work.how === 'NONE') return <GivenAnswers form={form} />;
  return <FormToFill {...props} form={form} />;
}

type SendFormStepProps = Pick<FormStepProps, 'auctionId' | 'entry' | 'isSending'> & {
  /** The form was sent before and nothing of it differs: there is nothing to send again. */
  hasNothingToSave: boolean;
};

/**
 * The button in the dialog's foot that sends the form. It is there once the form is: while the
 * form is on its way, or could not be read, there is nothing the button could send.
 */
export function SendFormStep({ auctionId, entry, isSending, hasNothingToSave }: SendFormStepProps) {
  const form = useStepForm(auctionId, entry);
  if (form.kind !== 'READY') return null;

  return <StepSendButton entry={entry} isSending={isSending} hasNothingToSave={hasNothingToSave} />;
}

type ReadForm = Extract<StepFormRead, { kind: 'READY' }>;

/** What the form asks, for someone who does not take part yet: the fields, with nothing to fill. */
function AskedFields({ form }: { form: ReadForm }) {
  const asked = askedOf(form.properties);
  if (asked.length === 0) return null;

  return (
    <div data-slot="step-form-asked" className="space-y-2">
      <p className="text-sm font-medium text-foreground">This form asks for</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {asked.map((field) => (
          <li key={field.name}>
            {field.label}
            {field.required && ' (required)'}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The person's answers, read-only: the step can no longer be worked on. */
function GivenAnswers({ form }: { form: ReadForm }) {
  if (!form.isAnswered) {
    return (
      <StepNote slot="step-form-unanswered" tone="muted">
        You gave no answers to this form.
      </StepNote>
    );
  }
  return (
    <div data-slot="step-form-answers">
      <AttrValues
        definitions={form.properties}
        values={form.values}
        filePlace={form.filePlace}
        title="Your answers"
      />
    </div>
  );
}

function FormToFill({
  entry,
  draft,
  onDraft,
  onSubmit,
  isSending,
  problem,
  form,
}: FormStepProps & { form: ReadForm }) {
  const [isUnanswered, setIsUnanswered] = useState(false);
  const values = draft ?? form.values;
  // One object for one refusal: the form puts the cursor into the first refused field whenever
  // the refusals change.
  const errors = useMemo(
    () => (isApiProblem(problem) ? propertyErrorsOf(problem.violations).errors : undefined),
    [problem],
  );

  function send(event: FormEvent) {
    event.preventDefault();
    const answers = answersToSend(form.properties, values);
    setIsUnanswered(answers === null);
    if (answers) onSubmit(answers);
  }

  return (
    <form
      id={formIdOf(entry.step.id ?? '')}
      data-slot="step-form"
      onSubmit={send}
      // The backend judges the answers, in the form designer's own sentences.
      noValidate
      className="space-y-4"
    >
      {entry.changeWaitsForAuctioneer && (
        <StepNote slot="step-change-waits" tone="info">
          Your change goes back to the auctioneer for confirmation, and the step counts again only
          once they confirm it.
        </StepNote>
      )}
      {isUnanswered && (
        // The button that sends is in the dialog's foot, the reason it did not at the form's top.
        <div ref={bringIntoView} data-slot="step-form-unanswered-problem" role="alert">
          <ErrorAlert message="Answer the form before you send it." />
        </div>
      )}
      <AttrForm
        definitions={form.properties}
        values={values}
        onChange={(next) => {
          setIsUnanswered(false);
          onDraft(next);
        }}
        errors={errors}
        filePlace={form.filePlace}
        disabled={isSending}
      />
    </form>
  );
}
