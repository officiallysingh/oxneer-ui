/** The files of a place that keeps them: an auction's, a listing's. */
import { getFile, listFiles, type FilePlace } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const fileQueries = {
  /** Every file of the place. Its key is the place's address, so each place has its own list. */
  list: (place: FilePlace) =>
    queryOptions({
      queryKey: ['files', place.address] as const,
      queryFn: () => listFiles(api, place),
    }),
  /** One file's description (name, type, size), for a place that is asked file by file. */
  one: (place: FilePlace, fileId: string) =>
    queryOptions({
      queryKey: ['files', place.address, fileId] as const,
      queryFn: () => getFile(api, place, fileId),
    }),
};
