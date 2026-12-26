'use client';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { ComponentCreateForm } from '../_components/component-form/ComponentCreateForm';
import { ComponentFormPage } from '../_components/component-form/ComponentFormPage';

export default function NewComponentPage() {
  return (
    <Can permission={P.components.create} fallback={<NoAccess />}>
      <ComponentFormPage
        title="New component"
        description="Fields kept under one name, to be put into catalogues and forms."
      >
        <ComponentCreateForm />
      </ComponentFormPage>
    </Can>
  );
}
