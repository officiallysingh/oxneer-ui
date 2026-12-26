'use client';

import { useState } from 'react';
import type { Component } from '@oxneer/api';
import { Puzzle } from 'lucide-react';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { TemplateCard } from '../_components/list/TemplateCard';
import { TagsCell } from '../_components/list/TemplateCells';
import { TemplateListFrame } from '../_components/list/TemplateListFrame';
import { buildComponentColumns } from './_components/componentColumns';
import { ComponentDetailsSheet } from './_components/ComponentDetailsSheet';
import { ComponentRowActions, type ComponentRowHandlers } from './_components/ComponentRowActions';
import { FieldsSummary } from './_components/ComponentSummary';
import { useComponentActionStates } from './_hooks/useComponentActionStates';
import { useComponentDeletion } from './_hooks/useComponentDeletion';
import { useComponentsList } from './_hooks/useComponentsList';
import { shownAfterDeleteOf } from '../_lib/shown-template';
import { componentHref, DELETE_KEEPS_COPIES } from './_lib/component-actions';

const ADD_COMPONENT = { href: componentHref.new, label: 'New component' };

export default function ComponentsPage() {
  const list = useComponentsList();
  const actions = useComponentActionStates();
  const deleteComponent = useComponentDeletion();
  const [viewing, setViewing] = useState<Component | null>(null);
  const [deleting, setDeleting] = useState<Component | null>(null);

  const handlers: ComponentRowHandlers = { onOpen: setViewing, onDelete: setDeleting };
  const confirmDelete = async () => {
    const component = deleting;
    setDeleting(null);
    if (!component || !(await deleteComponent(component))) return;
    setViewing((shown) => shownAfterDeleteOf(component, shown));
  };

  return (
    <>
      <TemplateListFrame
        title="Components"
        description="Fields kept under one name, to be put into catalogues and forms"
        one="component"
        many="components"
        list={list}
        columns={buildComponentColumns(handlers)}
        rowId={(component) => component.id}
        onOpen={setViewing}
        renderCard={(component) => (
          <TemplateCard
            name={component.name}
            description={component.description}
            onOpen={() => setViewing(component)}
            actions={<ComponentRowActions component={component} handlers={handlers} />}
          >
            <FieldsSummary component={component} />
            {component.tags.length > 0 && <TagsCell tags={component.tags} />}
          </TemplateCard>
        )}
        add={actions.mayAdd ? ADD_COMPONENT : undefined}
        emptyIcon={Puzzle}
        emptyHint="A component keeps fields under one name, to be put into catalogues and forms."
      />

      <ComponentDetailsSheet
        component={viewing}
        onClose={() => setViewing(null)}
        onDelete={setDeleting}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? `Delete ${deleting.name}?` : undefined}
        description={`The component is deleted for good. ${DELETE_KEEPS_COPIES}`}
        confirmLabel="Delete component"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
