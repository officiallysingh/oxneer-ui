/** The properties of a form or of a listing's catalogue, at the revision a record was written with. */
import { getDefinitionRevision } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const definitionQueries = {
  /**
   * One revision. Its properties never change; only a label may be corrected in place, so it is
   * read again like any other record and not kept for good.
   */
  revision: (typeId: string, revision: number) =>
    queryOptions({
      queryKey: ['definitions', typeId, revision] as const,
      queryFn: () => getDefinitionRevision(api, typeId, revision),
    }),
};
