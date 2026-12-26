'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Component } from '@oxneer/api';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';

import { ComponentCard } from './_components/ComponentCard';
import { buildComponentColumns } from './_components/componentColumns';
import { ComponentDetailsSheet } from './_components/ComponentDetailsSheet';
import type { ComponentRowHandlers } from './_components/ComponentRowActions';
import { ComponentsEmptyState, ComponentsListSkeleton } from './_components/ComponentsListStates';
import { useComponentActionStates } from './_hooks/useComponentActionStates';
import { useComponentDeletion } from './_hooks/useComponentDeletion';
import { useComponentsList } from './_hooks/useComponentsList';
import { componentHref, DELETE_KEEPS_COPIES } from './_lib/component-actions';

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
    if (component && (await deleteComponent(component))) setViewing(null);
  };
  const addButton = (className?: string) => (
    <Button asChild className={className}>
      <Link href={componentHref.new}>
        <Plus />
        New component
      </Link>
    </Button>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Components"
        description="Fields kept under one name, to be put into catalogues and forms"
        actions={
          <>
            <Tip label="Refresh">
              <Button
                variant="outline"
                size="icon"
                onClick={list.refresh}
                disabled={list.isReading}
                aria-label="Refresh"
              >
                <RefreshCw className={cn(list.isReading && 'animate-spin')} />
              </Button>
            </Tip>
            {actions.mayAdd && addButton('hidden md:inline-flex')}
          </>
        }
      />

      <QuickSearchInput
        value={list.search}
        onChange={list.setSearch}
        placeholder="Search components by name, description or tag"
        ariaLabel="Search components"
        shortcutKey="/"
        className="max-w-[520px]"
      />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what="list of components" onRetry={list.refresh} />
      ) : (
        <DataTable
          data={list.components}
          columns={buildComponentColumns(handlers)}
          isLoading={list.isLoading}
          hideSearch
          enableUrlState={false}
          getRowId={(component) => component.id}
          onRowClick={handlers.onOpen}
          manualPagination
          pageIndex={list.pageIndex}
          pageCount={list.totalPages}
          rowCount={list.totalRecords}
          pageSize={list.pageSize}
          onPageChange={list.setPageIndex}
          itemLabel="components"
          loadingState={<ComponentsListSkeleton />}
          emptyState={
            <ComponentsEmptyState
              searched={list.searched}
              onClearSearch={() => list.setSearch('')}
              mayAdd={actions.mayAdd}
            />
          }
          renderMobileCard={(component) => (
            <ComponentCard component={component} handlers={handlers} />
          )}
          mobileFooter={
            <ListMobileFooter
              action={actions.mayAdd ? addButton('h-11') : undefined}
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              pageSize={list.pageSize}
              itemCount={list.components.length}
              totalRecords={list.totalRecords}
              onPageChange={list.setPageIndex}
              isLoading={list.isLoading}
            />
          }
        />
      )}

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
    </div>
  );
}
