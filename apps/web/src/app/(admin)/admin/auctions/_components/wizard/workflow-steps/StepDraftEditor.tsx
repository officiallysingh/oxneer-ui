'use client';

import { useId, useState } from 'react';
import { Button, Input, RichTextEditor, Switch } from '@oxneer/ui';

import {
  TERMS_STEP,
  stepDraftProblemsOf,
  type StepDraft,
  type StepDraftField,
  type StepPhase,
} from '../../../_lib/wizard/workflow-steps';
import { LengthFields } from '../ui/LengthFields';
import { Field } from '../ui/wizard-ui';

const DEADLINE_HINT: Record<StepPhase, string> = {
  PRE_AUCTION: 'How long before the start the step must be done. Empty: by the start.',
  POST_AUCTION: 'How long after the award the step must be done. Empty: no deadline of its own.',
};

/**
 * A step that is not saved yet, edited in place: what every step has (its name, whether it must
 * be done, by when) and what its kind adds. It is checked here, before it joins the screen's list.
 */
export function StepDraftEditor({
  title,
  start,
  phase,
  saveLabel,
  onSave,
  onCancel,
}: {
  /** The name of the editor's group: which step is being made or changed. */
  title: string;
  start: StepDraft;
  phase: StepPhase;
  saveLabel: string;
  onSave: (step: StepDraft) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(start);
  const [problems, setProblems] = useState<Partial<Record<StepDraftField, string>>>({});

  function changeDraft(change: Partial<StepDraft>) {
    setProblems({});
    setDraft((before) => ({ ...before, ...change }));
  }

  function save() {
    const found = stepDraftProblemsOf(draft);
    if (Object.keys(found).length > 0) return setProblems(found);
    onSave(draft);
  }

  return (
    <div
      role="group"
      aria-label={title}
      className="space-y-3 rounded-md border border-border bg-muted/30 px-3 py-3"
    >
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name" htmlFor={`${id}-name`} error={problems.name}>
          <Input
            id={`${id}-name`}
            value={draft.name}
            maxLength={120}
            onChange={(event) => changeDraft({ name: event.target.value })}
            className="h-9"
          />
        </Field>
        <Field label="Description" htmlFor={`${id}-description`} optional>
          <Input
            id={`${id}-description`}
            value={draft.description}
            maxLength={300}
            onChange={(event) => changeDraft({ description: event.target.value })}
            className="h-9"
          />
        </Field>
      </div>
      {draft.kind === TERMS_STEP && (
        <Field label="Terms" error={problems.tncText}>
          <RichTextEditor
            value={draft.tncText}
            onChange={(tncText) => changeDraft({ tncText })}
            placeholder="The terms and conditions a participant accepts"
            minHeight="140px"
          />
        </Field>
      )}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <div className="flex items-center gap-2.5 pt-5">
          <Switch
            id={`${id}-mandatory`}
            checked={draft.mandatory}
            onCheckedChange={(mandatory) => changeDraft({ mandatory })}
            aria-label="Mandatory"
          />
          <label htmlFor={`${id}-mandatory`} className="text-xs leading-snug text-foreground">
            Participants must complete this step
          </label>
        </div>
        <Field label="Deadline" optional hint={DEADLINE_HINT[phase]}>
          <LengthFields
            name="Deadline"
            length={draft.deadline}
            onChange={(deadline) => changeDraft({ deadline })}
          />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={save}>
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
