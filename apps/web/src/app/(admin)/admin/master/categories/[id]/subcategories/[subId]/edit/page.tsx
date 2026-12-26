'use client';

import { useParams } from 'next/navigation';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { CategoryFormScreen } from '../../../../_components/CategoryFormScreen';

export default function EditSubCategoryPage() {
  const { id, subId } = useParams<{ id: string; subId: string }>();
  return (
    <Can permission={P.categories.update} fallback={<NoAccess />}>
      <CategoryFormScreen route={{ kind: 'subCategory', categoryId: id, id: subId }} />
    </Can>
  );
}
