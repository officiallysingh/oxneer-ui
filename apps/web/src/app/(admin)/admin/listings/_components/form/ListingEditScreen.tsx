'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

import {
  TemplateFormPage,
  TemplateFormSkeleton,
} from '@/app/(admin)/admin/metadata/_components/form/TemplateFormPage';
import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { P } from '@/lib/permissions';

import { listingQueries } from '../../_hooks/listingQueries';
import { LISTINGS_LIST } from '../../_lib/listing-actions';
import { ListingDetails } from '../view/ListingDetails';
import { ListingEditForm } from './ListingEditForm';

const ABOUT = 'Each part is saved on its own. The quantity is set when a listing is created.';

/** The page that changes a listing, for who may. */
export function ListingEditScreen() {
  return (
    <Can permission={P.listings.update} fallback={<NoAccess />}>
      <EditListing />
    </Can>
  );
}

function EditListing() {
  const { id } = useParams<{ id: string }>();
  const read = useQuery(listingQueries.detail(id));

  // The form stays once it is there: a later read that fails must not take away what was typed.
  if (!read.data) {
    if (read.isError) {
      return (
        <ProblemState
          problem={read.error}
          what="listing"
          onRetry={() => void read.refetch()}
          back={{ href: LISTINGS_LIST.href, label: 'Back to listings' }}
        />
      );
    }
    return (
      <TemplateFormPage list={LISTINGS_LIST} title="Edit listing" description={ABOUT}>
        <TemplateFormSkeleton what="listing" />
      </TemplateFormPage>
    );
  }

  const listing = read.data.data;
  if (!listing.editable) {
    return (
      <TemplateFormPage
        list={LISTINGS_LIST}
        title={listing.name}
        description="This listing can only be read."
      >
        {/* The view says why, above what it shows. */}
        <ListingDetails id={id} />
      </TemplateFormPage>
    );
  }
  return (
    <TemplateFormPage list={LISTINGS_LIST} title={`Edit ${listing.name}`} description={ABOUT}>
      <ListingEditForm key={id} id={id} opened={read.data} />
    </TemplateFormPage>
  );
}
