'use client';

import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button, Input, RichTextEditor, Switch } from '@oxneer/ui';

import { SegmentedControl } from '@/components/common/admin/SegmentedControl';

import { OPEN_EDITOR_SLOT, useOpenEditor } from '../../../_hooks/useOpenEditor';
import { useStepRules } from '../../../_hooks/useStepRules';
import {
  PHASE_WORDS,
  TERMS_STEP,
  isFormKind,
  isPaymentKind,
  needsDeadline,
  stepDraftProblemsOf,
  stepToDescribe,
  stepWithChange,
  takesPriceShare,
  type StepDraft,
  type StepPhase,
  type StepProblems,
  type TermsSource,
} from '../../../_lib/wizard/workflow-steps';
import { RowProblem } from '../offer-rules/DoesNotApply';
import { LengthFields } from '../ui/LengthFields';
import { StepDescription } from '../ui/LiveDescription';
import { Field } from '../ui/wizard-ui';
import { FormStepFields } from './FormStepFields';
import { PaymentStepFields } from './PaymentStepFields';
import { TermsDocument } from './TermsDocument';

const DEADLINE_HINT: Record<StepPhase, string> = {
  PRE_AUCTION: 'How long before the start the step must be done. Empty: by the start.',
  POST_AUCTION: 'How long after the award the step must be done. Empty: no deadline of its own.',
};
const DEADLINE_NEEDED_HINT = 'How long after the award the step must be done.';
const PRICE_SHARE_IS_MANDATORY = 'A payment that takes a share of the price is mandatory.';

const TERMS_SOURCES = [
  { value: 'TEXT', label: 'Typed text' },
  { value: 'DOCUMENT', label: 'Uploaded document' },
] as const;

/** The terms a participant accepts: written here, or a document. One of the two is sent. */
function TermsFields({
  draft,
  problem,
  onChange,
  onUploadingChange,
}: {
  draft: StepDraft;
  problem: string | undefined;
  onChange: (change: Partial<StepDraft>) => void;
  onUploadingChange: (isUploading: boolean) => void;
}) {
  return (
    <Field label="Terms" error={problem}>
      <SegmentedControl<TermsSource>
        label="Terms given as"
        options={TERMS_SOURCES}
        value={draft.termsAs}
        onChange={(termsAs) => onChange({ termsAs })}
      />
      {draft.termsAs === 'DOCUMENT' ? (
        <TermsDocument
          documentId={draft.tncBlobId}
          onChange={(tncBlobId) => onChange({ tncBlobId })}
          onUploadingChange={onUploadingChange}
        />
      ) : (
        <RichTextEditor
          value={draft.tncText}
          onChange={(tncText) => onChange({ tncText })}
          placeholder="The terms and conditions a participant accepts"
          minHeight="140px"
        />
      )}
    </Field>
  );
}

/**
 * A step edited in place: what every step has (its name, whether it must be done, by when) and
 * what its kind adds. It is checked here first. A step of a phase that is not saved then joins
 * the screen's list; a step of a saved phase is saved on its own, and what the backend refuses
 * comes back to its fields. While it is edited the platform describes it, as it would be saved.
 */
export function StepDraftEditor({
  title,
  start,
  phase,
  saveLabel,
  saved,
  busy = false,
  onSave,
  onCancel,
}: {
  /** The name of the editor's group: which step is being made or changed. */
  title: string;
  start: StepDraft;
  phase: StepPhase;
  saveLabel: string;
  /** The step as the auction holds it, when it is a saved one. */
  saved?: { description: string };
  /** The step's save is on its way. */
  busy?: boolean;
  /** Takes the checked step. A save that was refused answers what is wrong with it. */
  onSave: (step: StepDraft) => void | Promise<StepProblems | null>;
  onCancel: () => void;
}) {
  const id = useId();
  const rules = useStepRules(phase);
  const [draft, setDraft] = useState(start);
  const [problems, setProblems] = useState<StepProblems>({});
  // A document on its way is not the step's yet: the step is saved once it is stored.
  const [isUploading, setIsUploading] = useState(false);

  function changeDraft(change: Partial<StepDraft>) {
    setProblems({});
    setDraft((before) => stepWithChange(before, change));
  }

  const mustBeMandatory = takesPriceShare(draft);
  const deadlineIsNeeded = needsDeadline(draft, phase);

  const editor = useOpenEditor();

  async function save() {
    const found = stepDraftProblemsOf(draft, saved, rules);
    if (Object.keys(found).length > 0) return setProblems(found);
    const refused = await onSave(draft);
    if (refused) setProblems(refused);
  }

  return (
    <div
      ref={editor}
      data-slot={OPEN_EDITOR_SLOT}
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
        <Field
          label="Description"
          htmlFor={`${id}-description`}
          optional={!saved?.description}
          error={problems.description}
        >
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
        <TermsFields
          draft={draft}
          problem={problems.terms}
          onChange={changeDraft}
          onUploadingChange={setIsUploading}
        />
      )}
      {isFormKind(draft.kind) && (
        <FormStepFields draft={draft} problem={problems.form} onChange={changeDraft} />
      )}
      {isPaymentKind(draft.kind) && (
        <PaymentStepFields
          draft={draft}
          rules={rules}
          problems={{ mode: problems.mode, heads: problems.heads }}
          onChange={changeDraft}
        />
      )}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <div className="flex items-center gap-2.5 pt-5">
          <Switch
            id={`${id}-mandatory`}
            checked={draft.mandatory}
            disabled={mustBeMandatory}
            onCheckedChange={(mandatory) => changeDraft({ mandatory })}
            aria-label="Mandatory"
          />
          <label htmlFor={`${id}-mandatory`} className="text-xs leading-snug text-foreground">
            {PHASE_WORDS[phase].who} must complete this step
            {mustBeMandatory && (
              <span className="block text-[11px] text-muted-foreground">
                {PRICE_SHARE_IS_MANDATORY}
              </span>
            )}
          </label>
        </div>
        <Field
          label="Deadline"
          optional={!deadlineIsNeeded}
          hint={deadlineIsNeeded ? DEADLINE_NEEDED_HINT : DEADLINE_HINT[phase]}
          error={problems.deadline}
        >
          <LengthFields
            name="Deadline"
            length={draft.deadline}
            onChange={(deadline) => changeDraft({ deadline })}
          />
        </Field>
      </div>
      <StepDescription step={stepToDescribe(draft, phase, saved, rules)} />
      <RowProblem message={problems.step ?? null} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={busy || isUploading} onClick={() => void save()}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />}
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
