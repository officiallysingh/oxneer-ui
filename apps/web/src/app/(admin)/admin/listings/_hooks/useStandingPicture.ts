'use client';

import type { StoredFile } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { picturesOf } from '../_lib/listing-files';
import { listingQueries } from './listingQueries';

/**
 * The id of the picture that stands for a listing, as the backend answers it: the chosen
 * thumbnail, else the first picture uploaded. Null while it is read and for a listing without a
 * picture, which is not asked for one.
 */
export function useStandingPictureId(
  listingId: string,
  files: readonly StoredFile[] | undefined,
): string | null {
  const hasPicture = picturesOf(files ?? []).length > 0;
  const read = useQuery({ ...listingQueries.thumbnail(listingId), enabled: hasPicture });
  return hasPicture ? (read.data?.id ?? null) : null;
}
