'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { P } from '@/lib/permissions';

import { ComponentEditForm } from '../../_components/component-form/ComponentEditForm';
import { TemplateFormPage, TemplateFormSkeleton } from '../../../_components/form/TemplateFormPage';
import { componentQueries } from '../../_hooks/componentQueries';
import { COMPONENTS, COMPONENTS_LIST } from '../../_lib/component-actions';

const BACK_TO_COMPONENTS = { href: COMPONENTS, label: 'Back to components' };
const ABOUT = 'Catalogues and forms built with it earlier keep their copy of its fields.';

export default function EditComponentPage() {
  return (
    <Can permission={P.components.update} fallback={<NoAccess />}>
      <EditComponent />
    </Can>
  );
}

function EditComponent() {
  const { id } = useParams<{ id: string }>();
  const read = useQuery(componentQueries.detail(id));

  // The form stays once it is there: a later read that fails must not take away what was typed.
  if (!read.data) {
    if (read.isError) {
      return (
        <ProblemState
          problem={read.error}
          what="component"
          onRetry={() => void read.refetch()}
          back={BACK_TO_COMPONENTS}
        />
      );
    }
    return (
      <TemplateFormPage list={COMPONENTS_LIST} title="Edit component" description={ABOUT}>
        <TemplateFormSkeleton what="component" />
      </TemplateFormPage>
    );
  }

  return (
    <TemplateFormPage
      list={COMPONENTS_LIST}
      title={`Edit ${read.data.data.name}`}
      description={ABOUT}
    >
      <ComponentEditForm key={id} id={id} opened={read.data} />
    </TemplateFormPage>
  );
}
