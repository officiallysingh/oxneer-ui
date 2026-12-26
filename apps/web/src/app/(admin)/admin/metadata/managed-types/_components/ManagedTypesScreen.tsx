'use client';

import { useState } from 'react';
import type { ManagedType, ManagedTypeKind } from '@oxneer/api';
import { Database, FileText, type LucideIcon } from 'lucide-react';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { TemplateCard } from '../../_components/list/TemplateCard';
import { TagsCell } from '../../_components/list/TemplateCells';
import { TemplateListFrame } from '../../_components/list/TemplateListFrame';
import { useManagedTypeActionStates } from '../_hooks/useManagedTypeActionStates';
import { useManagedTypeDeletion } from '../_hooks/useManagedTypeDeletion';
import { useManagedTypesList } from '../_hooks/useManagedTypesList';
import { shownAfterDeleteOf } from '../../_lib/shown-template';
import { deleteConsequence, KINDS, managedTypeHref } from '../_lib/kinds';
import { buildManagedTypeColumns, LatestRevision } from './managedTypeColumns';
import { ManagedTypeDetailsSheet } from './ManagedTypeDetailsSheet';
import { ManagedTypeRowActions, type ManagedTypeRowHandlers } from './ManagedTypeRowActions';

/** The icons of the menu entries. */
const KIND_ICONS: Record<ManagedTypeKind, LucideIcon> = { CATALOGUE: Database, FORM: FileText };

/** The list of the managed types of one kind: the catalogues, or the forms. */
export function ManagedTypesScreen({ kind }: { kind: ManagedTypeKind }) {
  const words = KINDS[kind];
  const list = useManagedTypesList(kind);
  const actions = useManagedTypeActionStates();
  const deleteType = useManagedTypeDeletion();
  const [viewing, setViewing] = useState<ManagedType | null>(null);
  const [deleting, setDeleting] = useState<ManagedType | null>(null);

  const handlers: ManagedTypeRowHandlers = { onOpen: setViewing, onDelete: setDeleting };
  const confirmDelete = async () => {
    const type = deleting;
    setDeleting(null);
    if (!type || !(await deleteType(type))) return;
    setViewing((shown) => shownAfterDeleteOf(type, shown));
  };

  return (
    <>
      <TemplateListFrame
        title={words.title}
        description={words.about}
        one={words.one}
        many={words.many}
        list={list}
        columns={buildManagedTypeColumns(words, handlers)}
        rowId={(type) => type.id}
        onOpen={setViewing}
        renderCard={(type) => (
          <TemplateCard
            name={type.name}
            description={type.description}
            onOpen={() => setViewing(type)}
            actions={<ManagedTypeRowActions type={type} handlers={handlers} />}
          >
            <LatestRevision type={type} />
            {type.tags.length > 0 && <TagsCell tags={type.tags} />}
          </TemplateCard>
        )}
        add={
          actions.mayAdd
            ? { href: managedTypeHref(kind).new, label: `New ${words.one}` }
            : undefined
        }
        emptyIcon={KIND_ICONS[kind]}
        emptyHint={words.emptyHint}
      />

      <ManagedTypeDetailsSheet
        type={viewing}
        onClose={() => setViewing(null)}
        onDelete={setDeleting}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? `Delete ${deleting.name}?` : undefined}
        description={deleteConsequence(kind)}
        confirmLabel={`Delete ${words.one}`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
