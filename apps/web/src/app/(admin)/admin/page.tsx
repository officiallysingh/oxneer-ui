'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { firstNavItemFor } from '@/components/admin/nav-config';
import { LoadingBlock } from '@/components/common/admin/ListState';
import { useSession } from '@/hooks/useSession';

/** The admin's start: the first area the person may open. The admin layout lets in only people who have one. */
export default function AdminStartPage() {
  const router = useRouter();
  const { viewer } = useSession();
  const firstPage = firstNavItemFor(viewer);

  useEffect(() => {
    if (firstPage) router.replace(firstPage.href);
  }, [firstPage, router]);

  return <LoadingBlock message="Opening the admin…" />;
}
