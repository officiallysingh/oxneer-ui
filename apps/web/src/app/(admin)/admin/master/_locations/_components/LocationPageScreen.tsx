'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

import PageHeader from '@/components/common/admin/PageHeader';
import { PaginationBar } from '@/components/common/admin/PaginationBar';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';

import type { AreasPage, CitiesPage } from '../_hooks/useLocationPage';
import {
  ListHeaderActions,
  RecordList,
  ListBody,
  RecordsEmptyState,
} from '../../_components/ListParts';

interface LocationPageScreenProps<Row extends { id: string }> {
  title: string;
  description: string;
  /** "cities", "areas". */
  noun: string;
  icon: LucideIcon;
  list: Pick<CitiesPage | AreasPage, Exclude<keyof CitiesPage, 'rows'>> & { rows: Row[] };
  searchPlaceholder: string;
  /** What the search looks at: "the name of a city". */
  searchLooksAt: string;
  /** The screen's "add" button; none for who may not add. */
  add: { label: string; onClick: () => void } | null;
  renderRow: (row: Row) => ReactNode;
}

/** A list of all cities or of all areas: searched by the backend and read a page at a time. */
export function LocationPageScreen<Row extends { id: string }>({
  title,
  description,
  noun,
  icon,
  list,
  searchPlaceholder,
  searchLooksAt,
  add,
  renderRow,
}: LocationPageScreenProps<Row>) {
  return (
    <div className="space-y-4">
      <PageHeader
        title={title}
        description={description}
        actions={
          <ListHeaderActions onRefresh={list.refresh} isReading={list.isReading} add={add} />
        }
      />

      <QuickSearchInput
        value={list.search}
        onChange={list.setSearch}
        placeholder={searchPlaceholder}
        ariaLabel={`Search ${noun}`}
        shortcutKey="/"
        className="max-w-[520px]"
      />

      <ListBody list={list} what={`list of ${noun}`}>
        {list.rows.length === 0 ? (
          <RecordsEmptyState
            icon={icon}
            noun={noun}
            hint="An address is picked from states, their cities and the cities' areas."
            searched={list.searched}
            searchLooksAt={searchLooksAt}
            onClearSearch={() => list.setSearch('')}
            add={add}
          />
        ) : (
          <RecordList label={title}>{list.rows.map((row) => renderRow(row))}</RecordList>
        )}
      </ListBody>

      <PaginationBar
        pageIndex={list.pageIndex}
        pageCount={list.totalPages}
        pageSize={list.pageSize}
        itemCount={list.rows.length}
        totalRecords={list.totalRecords}
        onPageChange={list.setPageIndex}
        isLoading={list.isReading}
        itemLabel={noun}
      />
    </div>
  );
}
