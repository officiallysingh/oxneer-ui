/** The forms a step can ask for (managed types of the kind FORM), read for the step's editor. */
import { getFormType, listFormTypeRevisions, listFormTypes } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const formTypeQueries = {
  /** The forms that can be chosen. A deleted form is not among them. */
  list: () =>
    queryOptions({
      queryKey: ['form-types', 'list'] as const,
      queryFn: () => listFormTypes(api),
    }),
  /** The versions of one form, with what each changed. */
  revisions: (typeId: string) =>
    queryOptions({
      queryKey: ['form-types', typeId, 'revisions'] as const,
      queryFn: () => listFormTypeRevisions(api, typeId),
    }),
  /** One form by its id: the one a saved step holds, also after it was deleted. */
  one: (typeId: string) =>
    queryOptions({
      queryKey: ['form-types', typeId] as const,
      queryFn: () => getFormType(api, typeId),
    }),
};
