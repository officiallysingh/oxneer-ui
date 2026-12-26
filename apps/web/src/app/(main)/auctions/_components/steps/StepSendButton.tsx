'use client';

import { Loader2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import type { ChecklistStep } from '../../_lib/step-checklist';
import { sendInWords } from '../../_lib/step-words';
import { formIdOf } from './form-id';

interface StepSendButtonProps {
  entry: ChecklistStep;
  isSending: boolean;
  /** The step was sent before and nothing of it differs: there is nothing to send again. */
  hasNothingToSave: boolean;
}

/**
 * The button in the dialog's foot that sends a step's form. The form is in the dialog's body:
 * the button sends it by its id.
 */
export function StepSendButton({ entry, isSending, hasNothingToSave }: StepSendButtonProps) {
  const words = sendInWords(entry);

  return (
    <Button
      type="submit"
      form={formIdOf(entry.step.id ?? '')}
      disabled={isSending || hasNothingToSave}
    >
      {isSending && <Loader2 className="animate-spin" aria-hidden />}
      {isSending ? words.sending : words.send}
    </Button>
  );
}
