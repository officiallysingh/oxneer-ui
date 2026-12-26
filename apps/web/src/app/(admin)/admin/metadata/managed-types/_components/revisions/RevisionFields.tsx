'use client';

import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { DefinitionSections } from '../../../_components/list/TemplateSheet';
import { managedTypeQueries } from '../../_hooks/managedTypeQueries';

interface RevisionFieldsProps {
  typeId: string;
  revision: number;
}

/** The fields of one revision, read-only: their outline, and the form they make. */
export function RevisionFields({ typeId, revision }: RevisionFieldsProps) {
  const read = useQuery(managedTypeQueries.revision(typeId, revision));

  if (read.data) return <DefinitionSections definitions={read.data.properties ?? []} />;
  if (read.isError) {
    return (
      <ProblemState
        problem={read.error}
        what={`fields of revision ${revision}`}
        onRetry={() => void read.refetch()}
      />
    );
  }
  return <FieldsSkeleton />;
}

export function FieldsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading fields" className="space-y-2.5">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}
