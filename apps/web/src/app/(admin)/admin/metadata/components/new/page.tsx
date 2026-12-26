'use client';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { ComponentCreateForm } from '../_components/component-form/ComponentCreateForm';
import { TemplateFormPage } from '../../_components/form/TemplateFormPage';
import { COMPONENTS_LIST } from '../_lib/component-actions';

export default function NewComponentPage() {
  return (
    <Can permission={P.components.create} fallback={<NoAccess />}>
      <TemplateFormPage
        list={COMPONENTS_LIST}
        title="New component"
        description="Fields kept under one name, to be put into catalogues and forms."
      >
        <ComponentCreateForm />
      </TemplateFormPage>
    </Can>
  );
}
