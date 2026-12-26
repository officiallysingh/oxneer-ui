'use client';

import { useCallback, useMemo } from 'react';
import {
  chooseListingThumbnail,
  deleteFile,
  filesOfListing,
  isApiProblem,
  MAX_LISTING_FILES,
  type StoredFile,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useFileUploads } from '@/hooks/useFiles';
import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';
import { fileQueries } from '@/queries/files';

import { roomLeft } from '../_lib/listing-files';
import { listingQueries, readListingsAgain } from './listingQueries';
import type { ActBeside } from './useListingEdit';
import { useStandingPictureId } from './useStandingPicture';

/**
 * The files of a listing on its edit page: uploading, deleting, and choosing the picture that
 * stands for it. None of it is saved by a form: each is done at once.
 *
 * An upload moves nothing of the listing. The choice of a thumbnail and the delete of the
 * chosen one move its version, so both run beside the forms (`actBeside`).
 */
export function useListingFiles(listingId: string, actBeside: ActBeside) {
  const queryClient = useQueryClient();
  const place = useMemo(() => filesOfListing(listingId), [listingId]);
  const list = useQuery(fileQueries.list(place));
  const standingId = useStandingPictureId(listingId, list.data);

  // The first picture uploaded stands for the listing from then on.
  const readThumbnailAgain = useCallback(
    () =>
      void queryClient.invalidateQueries({
        queryKey: listingQueries.thumbnail(listingId).queryKey,
      }),
    [listingId, queryClient],
  );
  const uploads = useFileUploads(place, { onUploaded: readThumbnailAgain });

  const readAgain = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: fileQueries.list(place).queryKey }),
      readListingsAgain(queryClient),
    ]);
  };

  // As mutations, so that the app handles what no screen does: an ended session, a lost permission.
  const removal = useMutation({
    mutationFn: (file: StoredFile) => deleteFile(api, place, file.id as string),
  });
  const choice = useMutation({
    mutationFn: async (file: StoredFile) => {
      // A choice is not typed over time: it is sent on the version the listing has now.
      const held = await queryClient.fetchQuery({
        ...listingQueries.detail(listingId),
        staleTime: 0,
      });
      return chooseListingThumbnail(api, listingId, file.id as string, held.etag);
    },
  });

  /**
   * Whether the delete of the file moves the listing's version: only the delete of the picture
   * chosen as its thumbnail does (the listing names it). The forms take a new version only then.
   * After any other delete they stay on the one they hold: had someone else changed the listing
   * meanwhile, a new version taken here would let the next save pass over their change unasked.
   */
  const isChosenThumbnail = (file: StoredFile) => {
    const listing = queryClient.getQueryData(listingQueries.detail(listingId).queryKey);
    return listing?.data.thumbnailId === file.id;
  };

  const remove = (file: StoredFile) =>
    actBeside(async () => {
      const movesTheVersion = isChosenThumbnail(file);
      try {
        await removal.mutateAsync(file);
        return movesTheVersion;
      } catch (refusal) {
        // Somebody else deleted it first: the list is read again and no longer shows it.
        if (isApiProblem(refusal) && refusal.is('blob-not-found')) return movesTheVersion;
        tellProblem(refusal);
        return false;
      } finally {
        await readAgain();
      }
    });

  const chooseThumbnail = (picture: StoredFile) =>
    actBeside(async () => {
      try {
        await choice.mutateAsync(picture);
        toast.success(`${picture.fileName ?? 'The picture'} is the thumbnail now`);
        return true;
      } catch (refusal) {
        tellProblem(refusal);
        return false;
      } finally {
        await readAgain();
      }
    });

  const files = list.data;
  return {
    place,
    files,
    isLoading: list.isPending,
    problem: list.error,
    reload: () => void list.refetch(),
    uploads,
    /** The picture that stands for the listing. */
    standingId,
    remove,
    /** The id of the file whose delete is on its way. */
    removingId: removal.isPending ? (removal.variables?.id ?? null) : null,
    chooseThumbnail,
    /** The id of the picture whose choice is on its way. */
    choosingId: choice.isPending ? (choice.variables?.id ?? null) : null,
    isFull: files !== undefined && roomLeft(files, MAX_LISTING_FILES) === 0,
  };
}
