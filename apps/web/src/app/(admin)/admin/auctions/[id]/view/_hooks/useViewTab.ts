'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { openTab, type ViewTab } from '../_lib/stage';

/**
 * The open tab lives in `?tab=`, so a part of the view can be linked to and survives a reload.
 * Only a tab the view offers now opens: any other address shows the overview.
 */
export function useViewTab(offered: readonly ViewTab[]) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = openTab(searchParams.get('tab'), offered);

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === 'overview') params.delete('tab');
      else params.set('tab', next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return { tab, setTab };
}
