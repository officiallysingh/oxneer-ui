'use client';

import type { ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, type LucideIcon } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';

import type { PagedList } from '../../_hooks/usePagedSearch';
import {
  AddButton,
  TemplateListSkeleton,
  TemplatesEmptyState,
  type AddLink,
} from './TemplateListStates';

interface TemplateListFrameProps<Row> {
  title: string;
  description: string;
  /** What the rows are, one and several: "component", "components". */
  one: string;
  many: string;
  list: PagedList<Row>;
  columns: ColumnDef<Row, unknown>[];
  rowId: (row: Row) => string;
  /** Opens the read-only view of a row. */
  onOpen: (row: Row) => void;
  renderCard: (row: Row) => ReactNode;
  /** Left out for who may not create one. */
  add?: AddLink;
  emptyIcon: LucideIcon;
  /** What such a template is for, said when there is none yet. */
  emptyHint: string;
}

/** A list of templates: its header, its search, and the table or what stands in for it. */
export function TemplateListFrame<Row>({
  title,
  description,
  one,
  many,
  list,
  columns,
  rowId,
  onOpen,
  renderCard,
  add,
  emptyIcon,
  emptyHint,
}: TemplateListFrameProps<Row>) {
  return (
    <div className="space-y-4">
      <PageHeader
        title={title}
        description={description}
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
            {add && <AddButton add={add} className="hidden md:inline-flex" />}
          </>
        }
      />

      <QuickSearchInput
        value={list.search}
        onChange={list.setSearch}
        placeholder={`Search ${many} by name, description or tag`}
        ariaLabel={`Search ${many}`}
        shortcutKey="/"
        className="max-w-[520px]"
      />

      {Boolean(list.problem) && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what={`list of ${many}`} onRetry={list.refresh} />
      ) : (
        <DataTable
          data={list.rows}
          columns={columns}
          isLoading={list.isLoading}
          hideSearch
          enableUrlState={false}
          getRowId={rowId}
          onRowClick={onOpen}
          manualPagination
          pageIndex={list.pageIndex}
          pageCount={list.totalPages}
          rowCount={list.totalRecords}
          pageSize={list.pageSize}
          onPageChange={list.setPageIndex}
          itemLabel={many}
          loadingState={<TemplateListSkeleton many={many} />}
          emptyState={
            <TemplatesEmptyState
              searched={list.searched}
              onClearSearch={() => list.setSearch('')}
              one={one}
              many={many}
              icon={emptyIcon}
              hint={emptyHint}
              add={add}
            />
          }
          renderMobileCard={renderCard}
          mobileFooter={
            <ListMobileFooter
              action={add ? <AddButton add={add} className="h-11" /> : undefined}
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              pageSize={list.pageSize}
              itemCount={list.rows.length}
              totalRecords={list.totalRecords}
              onPageChange={list.setPageIndex}
              isLoading={list.isLoading}
            />
          }
        />
      )}
    </div>
  );
}
