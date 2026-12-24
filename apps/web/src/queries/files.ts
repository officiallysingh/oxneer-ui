/** The files of a place that keeps them: an auction's, a listing's. */
import { listFiles, type FilePlace } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const fileQueries = {
  /** Every file of the place. Its key is the place's address, so each place has its own list. */
  list: (place: FilePlace) =>
    queryOptions({
      queryKey: ['files', place.address] as const,
      queryFn: () => listFiles(api, place),
    }),
};
