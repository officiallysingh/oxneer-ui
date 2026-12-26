'use client';

import { useParams } from 'next/navigation';
import type { ManagedTypeDetails, ManagedTypeKind } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { Can } from '@/components/common/admin/Can';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { P } from '@/lib/permissions';

import { TemplateFormPage, TemplateFormSkeleton } from '../../_components/form/TemplateFormPage';
import { managedTypeQueries } from '../_hooks/managedTypeQueries';
import { KINDS, managedTypeHref, revisionLabel, type KindWords } from '../_lib/kinds';
import { ManagedTypeEditForm } from './form/ManagedTypeEditForm';
import { RevisionFields } from './revisions/RevisionFields';

/** The page that changes a catalogue or a form. `kind` is the kind of the route it stands under. */
export function ManagedTypeEditScreen({ kind }: { kind: ManagedTypeKind }) {
  return (
    <Can permission={P.managedTypes.update} fallback={<NoAccess />}>
      <EditManagedType routeKind={kind} />
    </Can>
  );
}

const listOf = (words: KindWords) => ({
  href: managedTypeHref(words.kind).list,
  label: words.title,
});

function EditManagedType({ routeKind }: { routeKind: ManagedTypeKind }) {
  const { id } = useParams<{ id: string }>();
  const read = useQuery(managedTypeQueries.detail(id));

  // The forms stay once they are there: a later read that fails must not take away what was typed.
  if (!read.data) {
    const words = KINDS[routeKind];
    if (read.isError) {
      return (
        <ProblemState
          problem={read.error}
          what={words.one}
          onRetry={() => void read.refetch()}
          back={{
            href: managedTypeHref(routeKind).list,
            label: `Back to ${words.title.toLowerCase()}`,
          }}
        />
      );
    }
    return (
      <TemplateFormPage
        list={listOf(words)}
        title={`Edit ${words.one}`}
        description={aboutOf(words)}
      >
        <TemplateFormSkeleton what={words.one} />
      </TemplateFormPage>
    );
  }

  // The words are those of the type's own kind, whichever route it was opened under.
  const type = read.data.data;
  const words = KINDS[type.type];
  return (
    <TemplateFormPage
      list={listOf(words)}
      title={`Edit ${type.name}`}
      description={`${revisionLabel(type.latestRevision)} is the latest. ${aboutOf(words)}`}
    >
      {type.deleted ? (
        <DeletedManagedType type={type} words={words} />
      ) : (
        <ManagedTypeEditForm key={id} id={id} opened={read.data} />
      )}
    </TemplateFormPage>
  );
}

function aboutOf(words: KindWords): string {
  const taker = words.takenBy.charAt(0).toUpperCase() + words.takenBy.slice(1);
  return `${taker} keeps the revision it was saved with.`;
}

interface DeletedManagedTypeProps {
  type: ManagedTypeDetails;
  words: KindWords;
}

/** A type that was deleted while records use it is read, and no longer changed. */
function DeletedManagedType({ type, words }: DeletedManagedTypeProps) {
  return (
    <div className="space-y-6">
      <ErrorAlert
        message={`This ${words.one} is deleted. The ${words.takers} that use it keep working; it can no longer be changed or chosen.`}
      />
      <RevisionFields typeId={type.id} revision={type.latestRevision} />
    </div>
  );
}
