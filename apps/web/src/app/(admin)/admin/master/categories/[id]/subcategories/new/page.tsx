'use client';

import { useParams } from 'next/navigation';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { CategoryFormScreen } from '../../../_components/CategoryFormScreen';

export default function NewSubCategoryPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Can permission={P.categories.create} fallback={<NoAccess />}>
      <CategoryFormScreen route={{ kind: 'newSubCategory', categoryId: id }} />
    </Can>
  );
}
