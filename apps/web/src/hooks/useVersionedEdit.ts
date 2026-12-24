'use client';

/**
 * A form that changes a record with `If-Match`.
 *
 * The rule: **the version the form sends advances only by its own save or by an explicit
 * reload.** A background read (polling, the tab getting the focus) never moves it and never
 * refills the form. So another person's change is never overwritten: the form says "changed
 * elsewhere", and a save is answered 409 `resource-changed`, which opens the conflict dialog.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { isApiProblem, type Versioned, type Written } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useState, type BaseSyntheticEvent } from 'react';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormReturn,
} from 'react-hook-form';
import type { ZodType } from 'zod';

import { showProblemOnForm, tellProblem } from '@/lib/forms/show-problem';

export interface VersionedEditOptions<Data, Values extends FieldValues, Key extends QueryKey> {
  /** The record as the page read it. The form is filled from it once. */
  opened: Versioned<Data>;
  /** The read of the same record. It goes on in the background and tells of changes by others. */
  latest: UseQueryOptions<Versioned<Data>, Error, Versioned<Data>, Key>;
  toValues: (data: Data) => Values;
  /**
   * The form's rules. A function of the held values where a rule depends on what is saved:
   * "a mobile number can be replaced, but not removed".
   */
  schema: FormRules<Values> | ((held: Values) => FormRules<Values>);
  /** `changed` names the fields that differ from the held version; `ifMatch` is its `ETag`. */
  save: (values: Values, changed: (keyof Values)[], ifMatch: string) => Promise<Written>;
  /** The queries that show this record, read again after a save. */
  invalidates: QueryKey;
  /** The app's own sentence for a save that worked: "User saved". */
  saved: string;
}

type FormRules<Values extends FieldValues> = ZodType<Values, Values>;

export interface VersionedEdit<Values extends FieldValues> {
  form: UseFormReturn<Values>;
  submit: (event?: BaseSyntheticEvent) => Promise<void>;
  isDirty: boolean;
  isSaving: boolean;
  /** Back to the held version, without reading. */
  discard: () => void;
  /** The record has a newer version than the form holds, and the form did not save it. */
  changedElsewhere: boolean;
  /** A save was refused because the record changed. Ends with one of the two reloads. */
  conflict: boolean;
  /** Reads the record again and fills the form from it. What was typed is gone. */
  reload: () => Promise<void>;
  /** Reads the record again and keeps the fields the person changed. */
  reloadKeepingTyped: () => Promise<void>;
  /**
   * Runs an action of the form that changes the record beside its save (a password reset), and
   * when it worked takes the record's new version, keeping what is typed. Without it the form
   * would hold the version its own action replaced, and say that someone else changed the record.
   */
  actBeside: (act: () => Promise<boolean>) => Promise<void>;
  /** Such an action runs: the form does not save until it holds the new version. */
  isActingBeside: boolean;
}

/** What the form was filled from, and the version it sends. */
interface Held<Values> {
  values: Values;
  etag: string;
  /** The version this form's own last save replaced. The cache may show it until the next read. */
  replaced: string | null;
}

export function useVersionedEdit<Data, Values extends FieldValues, Key extends QueryKey>({
  opened,
  latest: latestOptions,
  toValues,
  schema,
  save: saveFn,
  invalidates,
  saved,
}: VersionedEditOptions<Data, Values, Key>): VersionedEdit<Values> {
  const queryClient = useQueryClient();
  const [held, setHeld] = useState<Held<Values>>(() => ({
    values: toValues(opened.data),
    etag: opened.etag,
    replaced: null,
  }));
  const [conflict, setConflict] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(typeof schema === 'function' ? schema(held.values) : schema),
    defaultValues: held.values as DefaultValues<Values>,
  });
  const latest = useQuery(latestOptions);

  const save = useMutation({
    mutationFn: (values: Values) => saveFn(values, changedFields(values, held.values), held.etag),
    onSuccess: (written, values) => {
      setHeld((before) => ({
        values,
        etag: written.etag ?? before.etag,
        replaced: before.etag,
      }));
      form.reset(values);
      void queryClient.invalidateQueries({ queryKey: invalidates });
      toast.success(saved);
    },
    onError: (error) => {
      if (isApiProblem(error) && error.is('resource-changed')) return setConflict(true);
      showProblemOnForm(form, error);
    },
  });

  const fillFrom = (record: Versioned<Data>): Values => {
    const values = toValues(record.data);
    setHeld({ values, etag: record.etag, replaced: null });
    form.reset(values);
    setConflict(false);
    return values;
  };

  const readLatest = async (): Promise<Versioned<Data> | null> => {
    try {
      // A background read may be on its way, begun before the change the person reloads for.
      // Its answer must not pass for the newest, so it is dropped and a new read begun.
      await queryClient.cancelQueries({ queryKey: latestOptions.queryKey, exact: true });
      return await queryClient.fetchQuery({ ...latestOptions, staleTime: 0 });
    } catch (error) {
      tellProblem(error);
      return null;
    }
  };

  const [actingBeside, setActingBeside] = useState(false);

  const reload = async () => {
    const record = await readLatest();
    if (record) fillFrom(record);
  };

  const reloadKeepingTyped = async () => {
    const typed = form.getValues();
    const changed = changedFields(typed, held.values);
    const record = await readLatest();
    if (!record) return;

    fillFrom(record);
    for (const name of changed) {
      const field = name as Path<Values>;
      const value = typed[name] as PathValue<Values, Path<Values>>;
      form.setValue(field, value, { shouldDirty: true, shouldValidate: true });
    }
  };

  const actBeside = async (act: () => Promise<boolean>) => {
    setActingBeside(true);
    try {
      if (await act()) await reloadKeepingTyped();
    } finally {
      setActingBeside(false);
    }
  };

  const latestEtag = latest.data?.etag;
  const changedElsewhere =
    latestEtag !== undefined &&
    latestEtag !== held.etag &&
    latestEtag !== held.replaced &&
    !save.isPending;

  return {
    form,
    submit: form.handleSubmit((values) => {
      const nothingChanged = changedFields(values, held.values).length === 0;
      if (!nothingChanged && !actingBeside) save.mutate(values);
    }),
    isDirty: form.formState.isDirty,
    isSaving: save.isPending,
    discard: () => form.reset(held.values),
    changedElsewhere,
    conflict,
    reload,
    reloadKeepingTyped,
    actBeside,
    isActingBeside: actingBeside,
  };
}

/** The top-level fields whose value differs from the held one. */
export function changedFields<Values extends FieldValues>(
  values: Values,
  heldValues: Values,
): (keyof Values)[] {
  return Object.keys(values).filter(
    (name) => !isSameValue(values[name], heldValues[name]),
  ) as (keyof Values)[];
}

/** Form values are plain data (texts, numbers, flags, lists, objects), so their JSON tells them apart. */
function isSameValue(value: unknown, other: unknown): boolean {
  return JSON.stringify(value) === JSON.stringify(other);
}
