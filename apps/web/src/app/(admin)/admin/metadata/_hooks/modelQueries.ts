/** What a definition can be built from. It changes only with the backend, so one read serves the visit. */
import { listDataTypes, listRulesOfDataType, type DataTypeName } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const modelQueries = {
  /** Every data type with the platform's words for it. */
  dataTypes: () =>
    queryOptions({
      queryKey: ['metadata-model', 'data-types'] as const,
      queryFn: () => listDataTypes(api),
      staleTime: Infinity,
    }),
  /** The rules a property of the data type takes. */
  rulesOf: (dataType: DataTypeName) =>
    queryOptions({
      queryKey: ['metadata-model', 'rules', dataType] as const,
      queryFn: () => listRulesOfDataType(api, dataType),
      staleTime: Infinity,
    }),
};
