'use client';

import type { Component } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { usePagedRows, useSearchedPage, type PagedList } from '../../_hooks/usePagedSearch';
import { componentsQuery } from '../_lib/components-list';
import { componentQueries, readComponentsAgain } from './componentQueries';

/** The components, a page at a time, searched by the words of their name, description and tags. */
export function useComponentsList(): PagedList<Component> {
  const queryClient = useQueryClient();
  const at = useSearchedPage();
  const read = useQuery(componentQueries.list(componentsQuery(at.searched, at.pageIndex)));
  return usePagedRows(read, at, () => void readComponentsAgain(queryClient));
}
