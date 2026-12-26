'use client';

import { useState } from 'react';
import {
  isApiProblem,
  saveListingCatalogueValues,
  type Listing,
  type PropertyDefinition,
  type Versioned,
} from '@oxneer/api';
import { useQueryClient } from '@tanstack/react-query';

import { managedTypeQueries } from '@/app/(admin)/admin/metadata/managed-types/_hooks/managedTypeQueries';
import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';
import {
  propertyErrorsOf,
  type PropertyErrors,
  type PropertyValues,
} from '@/lib/attributes/form-values';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  catalogueRules,
  catalogueToSend,
  catalogueValuesOf,
  valuesForRevision,
  withoutErrorsOfChanged,
  type CatalogueChoice,
  refusalAtTheValues,
} from '../_lib/catalogue-form';
import { listingQueries } from './listingQueries';

const NOTHING_REFUSED: PropertyErrors = {};

/**
 * The form of a listing's catalogue values: the catalogue, the revision of it the values are
 * for, and the values. It is saved whole, on its own, with the version of the listing it holds.
 *
 * `afterSave` runs when the backend has taken the values and before the form says so: the other
 * forms of the page take the listing's new version there.
 */
export function useListingCatalogueEdit(
  id: string,
  opened: Versioned<Listing>,
  afterSave: () => Promise<void>,
) {
  const queryClient = useQueryClient();
  // What the backend refused of the values, by the property's path. The fields show it.
  const [refused, setRefused] = useState<PropertyErrors>(NOTHING_REFUSED);
  const [isTurning, setIsTurning] = useState(false);

  const fieldsOf = async (typeId: string, revision: number): Promise<PropertyDefinition[]> => {
    const read = await queryClient.ensureQueryData(managedTypeQueries.revision(typeId, revision));
    return read.properties ?? [];
  };

  const edit = useVersionedEdit({
    opened,
    latest: listingQueries.detail(id),
    toValues: catalogueValuesOf,
    schema: catalogueRules,
    save: async (typed, _changed, ifMatch) => {
      setRefused(NOTHING_REFUSED);
      const fields = await fieldsOf(typed.typeId, typed.revision);
      try {
        const saved = await saveListingCatalogueValues(
          api,
          id,
          catalogueToSend(typed, fields),
          ifMatch,
        );
        await afterSave();
        return saved;
      } catch (refusal) {
        if (!isApiProblem(refusal)) throw refusal;
        setRefused(propertyErrorsOf(refusal.violations).errors);
        throw refusalAtTheValues(refusal, fields);
      }
    },
    invalidates: listingQueries.all,
    saved: 'Catalogue values saved',
  });
  const { form } = edit;

  const setValues = (values: PropertyValues) => {
    const before = form.getValues('values');
    setRefused((refusedNow) => withoutErrorsOfChanged(refusedNow, before, values));
    form.setValue('values', values, { shouldDirty: true });
  };

  /** Turns the form to other fields: what was entered is kept where the new fields have its name. */
  const turnTo = async (typeId: string, revision: number, entered: PropertyValues) => {
    setIsTurning(true);
    try {
      const fields = await fieldsOf(typeId, revision);
      form.setValue('typeId', typeId, { shouldDirty: true, shouldValidate: true });
      form.setValue('revision', revision, { shouldDirty: true });
      form.setValue('values', valuesForRevision(fields, entered), { shouldDirty: true });
      setRefused(NOTHING_REFUSED);
    } catch (problem) {
      tellProblem(problem);
    } finally {
      setIsTurning(false);
    }
  };

  const discard = () => {
    edit.discard();
    setRefused(NOTHING_REFUSED);
  };

  /** Another catalogue starts empty; the listing's own comes back as it is saved. */
  const choose = (choice: CatalogueChoice) => {
    const isTheSavedOne = choice.id === form.formState.defaultValues?.typeId;
    if (isTheSavedOne) return discard();
    void turnTo(choice.id, choice.latestRevision, {});
  };

  /** The same catalogue in a newer revision, with the values entered so far. */
  const moveToRevision = (revision: number) =>
    void turnTo(form.getValues('typeId'), revision, form.getValues('values'));

  return {
    edit,
    refused,
    setValues,
    choose,
    moveToRevision,
    discard,
    /** The fields of another catalogue or revision are on their way. */
    isTurning,
    /** After a reload that drops what was typed, what was said about it goes too. */
    forgetRefusals: () => setRefused(NOTHING_REFUSED),
  };
}

export type ListingCatalogueEdit = ReturnType<typeof useListingCatalogueEdit>;
