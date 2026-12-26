'use client';

import { useEffect, useRef } from 'react';
import { updateListing, type Listing, type Versioned } from '@oxneer/api';

import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';

import { detailsChangeOf, detailsRules, detailsValuesOf } from '../_lib/listing-form';
import { listingQueries } from './listingQueries';
import { namingTheRefusedField } from './listingRefusals';
import { useListingCatalogueEdit } from './useListingCatalogueEdit';

/** How the form that did not save takes the listing's new version, keeping what is typed in it. */
interface TakeNewVersion {
  details: () => Promise<void>;
  catalogue: () => Promise<void>;
}

/** Runs a change of the listing beside its forms, which take the listing's new version after it. */
export type ActBeside = (act: () => Promise<boolean>) => Promise<void>;

/**
 * The edit of a listing. Its details and its catalogue values are two forms, each saved by a
 * call of its own, and both send the one version of the listing. So when one saves, or a file
 * or the thumbnail changes the listing beside them, the other takes the new version: without
 * that it would hold the version its own page replaced, and say that someone else changed the
 * listing.
 */
export function useListingEdit(id: string, opened: Versioned<Listing>) {
  const other = useRef<TakeNewVersion | null>(null);

  const details = useVersionedEdit({
    opened,
    latest: listingQueries.detail(id),
    toValues: detailsValuesOf,
    schema: detailsRules,
    save: async (values, changed, ifMatch) => {
      const change = detailsChangeOf(values, changed);
      const saved = await updateListing(api, id, change, ifMatch).catch(
        async (refusal: unknown) => {
          throw await namingTheRefusedField(refusal, change, id);
        },
      );
      await other.current?.catalogue();
      return saved;
    },
    invalidates: listingQueries.all,
    saved: 'Details saved',
  });

  const catalogue = useListingCatalogueEdit(id, opened, async () => {
    await other.current?.details();
  });

  // The two forms name each other, and a save runs long after the render that began it.
  useEffect(() => {
    other.current = {
      details: details.reloadKeepingTyped,
      catalogue: catalogue.edit.reloadKeepingTyped,
    };
  });

  const actBeside: ActBeside = (act) =>
    details.actBeside(async () => {
      const changedTheListing = await act();
      if (changedTheListing) await other.current?.catalogue();
      return changedTheListing;
    });

  return {
    details,
    catalogue,
    /** A change of the listing beside its forms (a thumbnail, a file). */
    actBeside,
    /** A form saves or takes a new version: nothing else changes the listing meanwhile. */
    isBusy: details.isSaving || details.isActingBeside || catalogue.edit.isSaving,
    hasTyped: details.isDirty || catalogue.edit.isDirty,
    changedElsewhere: details.changedElsewhere || catalogue.edit.changedElsewhere,
    conflict: details.conflict || catalogue.edit.conflict,
    reload: async () => {
      await details.reload();
      await catalogue.edit.reload();
      catalogue.forgetRefusals();
    },
    reloadKeepingTyped: async () => {
      await details.reloadKeepingTyped();
      await catalogue.edit.reloadKeepingTyped();
    },
  };
}
