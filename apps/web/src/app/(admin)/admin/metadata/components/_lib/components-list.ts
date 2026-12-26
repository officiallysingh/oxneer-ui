/** How the list of components is asked for: a page, by name, searched by phrases. */
import type { ComponentQuery } from '@oxneer/api';

import { pageQueryOf } from '../../_lib/list-query';

export function componentsQuery(typed: string, pageIndex: number): ComponentQuery {
  return pageQueryOf(typed, pageIndex);
}
