'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import type { ManagedTypeKind } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { P } from '@/lib/permissions';

import { TemplateFormPage, TemplateFormSkeleton } from '../../_components/form/TemplateFormPage';
import { managedTypeQueries } from '../_hooks/managedTypeQueries';
import { COPY_PARAM, KINDS, managedTypeHref, type KindWords } from '../_lib/kinds';
import { copyValuesOf, NEW_TYPE } from '../_lib/managed-type-form';
import { ManagedTypeCreateForm } from './form/ManagedTypeCreateForm';

/** The page that creates a catalogue or a form, empty or begun from the fields of another. */
export function ManagedTypeNewScreen({ kind }: { kind: ManagedTypeKind }) {
  return (
    <Can permission={P.managedTypes.create} fallback={<NoAccess />}>
      {/* The address is read in the browser: the boundary lets the rest of the page be rendered before. */}
      <Suspense fallback={<TemplateFormSkeleton what={KINDS[kind].one} />}>
        <NewManagedType kind={kind} />
      </Suspense>
    </Can>
  );
}

function NewManagedType({ kind }: { kind: ManagedTypeKind }) {
  const words = KINDS[kind];
  const copiedId = useSearchParams().get(COPY_PARAM);

  return (
    <TemplateFormPage
      list={{ href: managedTypeHref(kind).list, label: words.title }}
      title={`New ${words.one}`}
      description={words.emptyHint}
    >
      {copiedId ? (
        <CopyOfManagedType kind={kind} copiedId={copiedId} words={words} />
      ) : (
        <ManagedTypeCreateForm kind={kind} initial={NEW_TYPE} />
      )}
    </TemplateFormPage>
  );
}

interface CopyOfManagedTypeProps {
  kind: ManagedTypeKind;
  copiedId: string;
  words: KindWords;
}

/** The form that creates, begun from the fields of the type that is duplicated. */
function CopyOfManagedType({ kind, copiedId, words }: CopyOfManagedTypeProps) {
  const read = useQuery(managedTypeQueries.detail(copiedId));

  if (read.data) {
    return (
      <ManagedTypeCreateForm key={copiedId} kind={kind} initial={copyValuesOf(read.data.data)} />
    );
  }
  if (read.isError) {
    return (
      <ProblemState
        problem={read.error}
        what={`${words.one} to duplicate`}
        onRetry={() => void read.refetch()}
        back={{ href: managedTypeHref(kind).list, label: `Back to ${words.title.toLowerCase()}` }}
      />
    );
  }
  return <TemplateFormSkeleton what={words.one} />;
}
