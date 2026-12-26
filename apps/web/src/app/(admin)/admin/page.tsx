'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { startNavItemFor } from '@/components/admin/nav-config';
import { LoadingBlock } from '@/components/common/admin/ListState';
import { useSession } from '@/hooks/useSession';

/** The admin's start: the area the person's work is in. The admin layout lets in only people who may open one. */
export default function AdminStartPage() {
  const router = useRouter();
  const { viewer } = useSession();
  const startPage = startNavItemFor(viewer);

  useEffect(() => {
    if (startPage) router.replace(startPage.href);
  }, [startPage, router]);

  return <LoadingBlock message="Opening the admin…" />;
}
