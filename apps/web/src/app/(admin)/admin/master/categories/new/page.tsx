'use client';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { CategoryFormScreen } from '../_components/CategoryFormScreen';

export default function NewCategoryPage() {
  return (
    <Can permission={P.categories.create} fallback={<NoAccess />}>
      <CategoryFormScreen route={{ kind: 'newCategory' }} />
    </Can>
  );
}
