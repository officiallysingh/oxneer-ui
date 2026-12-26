'use client';

import { useQuery } from '@tanstack/react-query';

import { managedTypeQueries } from '@/app/(admin)/admin/metadata/managed-types/_hooks/managedTypeQueries';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { catalogueChoicesOf, type HeldCatalogue } from '../_lib/catalogue-form';

/**
 * The catalogues a listing can take, and the one it holds when that is no longer among them: a
 * deleted catalogue is not listed, but a listing saved with it keeps it.
 *
 * Who may not read the catalogues is offered none: they change the values of the catalogue the
 * listing has, whose fields are read without that permission.
 */
export function useCatalogueChoices(heldTypeId: string | null) {
  const { viewer } = useSession();
  const mayChoose = viewer.can(P.managedTypes.read);
  const list = useQuery({ ...managedTypeQueries.summaries('CATALOGUE'), enabled: mayChoose });

  const isUnlisted =
    mayChoose &&
    heldTypeId !== null &&
    list.isSuccess &&
    !list.data.some((catalogue) => catalogue.id === heldTypeId);
  const unlisted = useQuery({
    ...managedTypeQueries.detail(heldTypeId ?? ''),
    enabled: isUnlisted,
  }).data?.data;
  const held: HeldCatalogue | null =
    isUnlisted && unlisted
      ? { id: unlisted.id, name: unlisted.name, latestRevision: unlisted.latestRevision }
      : null;

  return {
    mayChoose,
    isReading: mayChoose && list.isPending,
    problem: list.error,
    readAgain: () => void list.refetch(),
    choices: catalogueChoicesOf(list.data ?? [], held),
  };
}
