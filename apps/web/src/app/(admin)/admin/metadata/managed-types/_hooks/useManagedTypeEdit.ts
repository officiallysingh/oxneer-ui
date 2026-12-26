'use client';

import { useEffect, useRef, useState } from 'react';
import {
  saveManagedTypeProperties,
  updateManagedType,
  type ManagedTypeDetails,
  type Versioned,
} from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';

import {
  detailsChangeOf,
  detailsRules,
  detailsValuesOf,
  fieldsRules,
  fieldsValuesOf,
  propertiesOf,
} from '../_lib/managed-type-form';
import { draftsKeptOver, type PropertyDraft } from '../../_lib/property-draft';
import { writtenRevisionOf, type WrittenRevision } from '../_lib/revisions';
import { managedTypeQueries } from './managedTypeQueries';
import { namingTheTakenField } from './managedTypeRefusals';

/** How the part that did not save takes the type's new version, keeping what is typed in it. */
interface TakeNewVersion {
  details: () => Promise<void>;
  fields: () => Promise<void>;
}

/**
 * The edit of a managed type. Its details (name, description, tags) and its fields are saved
 * each on their own, by calls of their own, and both send the one version of the type. So when
 * one part saves, the other takes the new version from it: without that it would hold the
 * version its own page replaced, and say that someone else changed the type.
 */
export function useManagedTypeEdit(id: string, opened: Versioned<ManagedTypeDetails>) {
  const latest = managedTypeQueries.detail(id);
  const type = useQuery(latest).data?.data ?? opened.data;
  const other = useRef<TakeNewVersion | null>(null);
  const [note, setNote] = useState('');
  const [written, setWritten] = useState<WrittenRevision | null>(null);

  // What the fields form shows now, asked when a read arrives. Set below: the form comes of the hook it is given to.
  const shownFields = useRef<(() => PropertyDraft[]) | null>(null);

  const details = useVersionedEdit({
    opened,
    latest,
    toValues: detailsValuesOf,
    schema: detailsRules,
    save: async (values, changed, ifMatch) => {
      const change = detailsChangeOf(values, changed);
      const saved = await updateManagedType(api, id, change, ifMatch).catch(
        async (refusal: unknown) => {
          throw await namingTheTakenField(refusal, change, id);
        },
      );
      await other.current?.fields();
      return saved;
    },
    invalidates: managedTypeQueries.all,
    saved: 'Details saved',
  });

  const fields = useVersionedEdit({
    opened,
    latest,
    toValues: (read) => ({
      properties: draftsKeptOver(shownFields.current?.(), fieldsValuesOf(read).properties),
    }),
    schema: fieldsRules,
    save: async (values, _changed, ifMatch) => {
      const latestBefore = type.latestRevision;
      const saved = await saveManagedTypeProperties(api, id, propertiesOf(values, note), ifMatch);
      setWritten(writtenRevisionOf(saved.revision, latestBefore));
      setNote('');
      await other.current?.details();
      return saved;
    },
    invalidates: managedTypeQueries.all,
    saved: 'Fields saved',
  });

  // The two parts name each other, and a save runs long after the render that began it.
  useEffect(() => {
    other.current = { details: details.reloadKeepingTyped, fields: fields.reloadKeepingTyped };
    shownFields.current = () => fields.form.getValues('properties');
  });

  return {
    /** The type as it was last read: its name and its latest revision, for the page's words. */
    type,
    details,
    fields,
    /** What changed, in the person's words: sent with the next save of the fields. */
    note,
    setNote,
    /** Where the last save of the fields was written. Null before the first. */
    written,
    hasTyped: details.isDirty || fields.isDirty,
    changedElsewhere: details.changedElsewhere || fields.changedElsewhere,
    conflict: details.conflict || fields.conflict,
    reload: async () => {
      await details.reload();
      await fields.reload();
    },
    reloadKeepingTyped: async () => {
      await details.reloadKeepingTyped();
      await fields.reloadKeepingTyped();
    },
  };
}

export type ManagedTypeEdit = ReturnType<typeof useManagedTypeEdit>;
