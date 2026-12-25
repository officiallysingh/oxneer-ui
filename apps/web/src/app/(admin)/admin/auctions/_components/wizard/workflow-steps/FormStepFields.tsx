'use client';

import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
} from '@oxneer/ui';

import { AttrForm, AttrFormSkeleton } from '@/components/common/attributes/AttrForm';
import { initialValuesOf } from '@/lib/attributes/form-values';
import { definitionQueries } from '@/queries/definitions';

import { formTypeQueries } from '../../../_hooks/formTypeQueries';
import { changesLine, revisionLabel, revisionsNewestFirst } from '../../../_lib/wizard/form-types';
import { PARTICIPATION_FORM_STEP, type StepDraft } from '../../../_lib/wizard/workflow-steps';
import { ListNotRead } from '../ui/ListNotRead';
import { Field, MutedNote } from '../ui/wizard-ui';

const NO_FORMS = 'No form has been made yet. Forms are made under Metadata.';
const FORM_DELETED = 'This form was deleted. The step keeps it; a new step can’t take it.';
const NEWER_VERSION = 'A newer version of this form exists.';

/** A form to choose from, as the picker shows it. */
interface FormChoice {
  id: string;
  name: string;
  latestRevision: number;
  /** Deleted since the step took it: no longer in the list, still the step's. */
  deleted: boolean;
}

/**
 * The forms to choose from, and the one the step holds when it is no longer among them: a form
 * deleted since is not listed, but a step that took it keeps it.
 */
function useFormChoices(heldTypeId: string) {
  const list = useQuery(formTypeQueries.list());
  const listed: FormChoice[] = (list.data ?? []).map((form) => ({
    id: form.id ?? '',
    name: form.name ?? '',
    latestRevision: form.latestRevision ?? 1,
    deleted: false,
  }));
  const isMissing =
    heldTypeId !== '' && list.isSuccess && !listed.some((form) => form.id === heldTypeId);
  const held = useQuery({ ...formTypeQueries.one(heldTypeId), enabled: isMissing });
  const unlisted: FormChoice[] =
    isMissing && held.data
      ? [
          {
            id: heldTypeId,
            name: held.data.name ?? '',
            latestRevision: held.data.latestRevision ?? 1,
            deleted: true,
          },
        ]
      : [];

  return { list, choices: [...unlisted, ...listed] };
}

/** The version of the chosen form the step keeps, with what that version changed. */
function VersionField({
  form,
  revision,
  onChange,
}: {
  form: FormChoice;
  revision: number;
  onChange: (revision: number) => void;
}) {
  const id = useId();
  const revisions = useQuery(formTypeQueries.revisions(form.id));

  if (revisions.isPending) {
    return (
      <Field label="Version">
        <Skeleton className="h-9 w-full" />
      </Field>
    );
  }
  if (revisions.error) {
    return (
      <Field label="Version">
        <ListNotRead what="The versions" onReadAgain={() => void revisions.refetch()} />
      </Field>
    );
  }

  const offered = revisionsNewestFirst(revisions.data);
  const chosen = offered.find((one) => one.revision === revision);
  const said = [chosen?.note, changesLine(chosen?.changes)].filter(Boolean).join(' · ');

  return (
    <Field label="Version" htmlFor={id} hint={said || undefined}>
      <Select value={String(revision)} onValueChange={(value) => onChange(Number(value))}>
        <SelectTrigger id={id} aria-label="Version" className="h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {offered.map((one) => (
            <SelectItem key={one.revision} value={String(one.revision)}>
              {revisionLabel(one.revision ?? 0, form.latestRevision)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** The fields of the chosen version, as a participant will meet them. Nothing is filled in here. */
function FormFieldsPreview({ typeId, revision }: { typeId: string; revision: number }) {
  const definition = useQuery(definitionQueries.revision(typeId, revision));

  return (
    <div
      role="group"
      aria-label="What participants fill"
      className="space-y-2 rounded-md border border-border bg-background px-3 py-3"
    >
      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        What participants fill
      </p>
      {definition.isPending && <AttrFormSkeleton fields={2} />}
      {definition.error && (
        <ListNotRead what="The form’s fields" onReadAgain={() => void definition.refetch()} />
      )}
      {definition.data && (
        <AttrForm
          definitions={definition.data.properties ?? []}
          values={initialValuesOf(definition.data.properties ?? [])}
          onChange={() => undefined}
          disabled
        />
      )}
    </div>
  );
}

/**
 * What a form step adds: the form participants fill, picked from the forms made under Metadata,
 * and the version of it the step keeps. A new step takes the latest; an older one can be picked.
 * The participation form also says whether the auctioneer approves each entry.
 */
export function FormStepFields({
  draft,
  problem,
  onChange,
}: {
  draft: StepDraft;
  problem: string | undefined;
  onChange: (change: Partial<StepDraft>) => void;
}) {
  const id = useId();
  const { list, choices } = useFormChoices(draft.typeId);
  const chosen = choices.find((form) => form.id === draft.typeId) ?? null;

  function pick(typeId: string) {
    const picked = choices.find((form) => form.id === typeId);
    if (picked) onChange({ typeId, revision: picked.latestRevision });
  }

  if (list.isPending) {
    return (
      <Field label="Form">
        <Skeleton className="h-9 w-full" />
      </Field>
    );
  }
  if (list.error) {
    return (
      <Field label="Form">
        <ListNotRead what="The forms" onReadAgain={() => void list.refetch()} />
      </Field>
    );
  }
  if (choices.length === 0) {
    return (
      <Field label="Form" error={problem}>
        <MutedNote>{NO_FORMS}</MutedNote>
      </Field>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Form" htmlFor={`${id}-form`} error={problem}>
          <Select value={draft.typeId} onValueChange={pick}>
            <SelectTrigger id={`${id}-form`} aria-label="Form" className="h-9">
              <SelectValue placeholder="Choose a form" />
            </SelectTrigger>
            <SelectContent>
              {choices.map((form) => (
                <SelectItem key={form.id} value={form.id} disabled={form.deleted}>
                  {form.deleted ? `${form.name} (deleted)` : form.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {chosen && (
          <VersionField
            form={chosen}
            revision={draft.revision}
            onChange={(revision) => onChange({ revision })}
          />
        )}
      </div>
      {chosen?.deleted && <MutedNote>{FORM_DELETED}</MutedNote>}
      {chosen && !chosen.deleted && draft.revision < chosen.latestRevision && (
        <MutedNote>{NEWER_VERSION}</MutedNote>
      )}
      {draft.kind === PARTICIPATION_FORM_STEP && (
        <div className="flex items-center gap-2.5">
          <Switch
            id={`${id}-approval`}
            checked={draft.manualApproval}
            onCheckedChange={(manualApproval) => onChange({ manualApproval })}
            aria-label="Manual approval"
          />
          <label htmlFor={`${id}-approval`} className="text-xs leading-snug text-foreground">
            The auctioneer approves each entry before the participant can take part
          </label>
        </div>
      )}
      {chosen && draft.revision > 0 && (
        <FormFieldsPreview typeId={draft.typeId} revision={draft.revision} />
      )}
    </div>
  );
}
