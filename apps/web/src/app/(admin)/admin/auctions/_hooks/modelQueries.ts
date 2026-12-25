/**
 * The backend's model lists: the choices the setup offers, each with the platform's label. They
 * change only with a new version of the backend, so each is read once for the session.
 */
import { listEntryCloseTypes } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const modelQueries = {
  /** The three answers to "until when can people enter?". */
  entryCloseTypes: () =>
    queryOptions({
      queryKey: ['auction-model', 'entry-close-types'] as const,
      queryFn: () => listEntryCloseTypes(api),
      staleTime: Infinity,
    }),
};
