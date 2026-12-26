/** How the list of one kind of managed type is asked for: a page, by name, searched by phrases. */
import type { ManagedTypeKind, ManagedTypeQuery } from '@oxneer/api';

import { pageQueryOf } from '../../_lib/list-query';

export function managedTypesQuery(
  kind: ManagedTypeKind,
  typed: string,
  pageIndex: number,
): ManagedTypeQuery {
  return { type: kind, ...pageQueryOf(typed, pageIndex) };
}
