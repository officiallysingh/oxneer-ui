'use client';

import Link from 'next/link';
import { ArrowLeft, Pencil } from 'lucide-react';
import { Button } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import PageHeader from '@/components/common/admin/PageHeader';

import { listingQueries } from '../../_hooks/listingQueries';
import { useListingActionStates } from '../../_hooks/useListingActionStates';
import { listingHref, stateOf } from '../../_lib/listing-actions';
import { ListingDetails } from './ListingDetails';

/** The page of one listing: who may change it gets the way to its form, unless it is read-only for good. */
export function ListingViewScreen({ id }: { id: string }) {
  const listing = useQuery(listingQueries.detail(id)).data?.data;
  const actions = useListingActionStates();
  const edit = listing ? stateOf(actions.of(listing), 'edit') : undefined;

  return (
    <div className="space-y-4">
      <PageHeader
        title={listing?.name ?? 'Listing'}
        description={filedUnder(listing)}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={listingHref.list}>
                <ArrowLeft />
                Listings
              </Link>
            </Button>
            {edit?.enabled && (
              <Button asChild>
                <Link href={listingHref.edit(id)}>
                  <Pencil />
                  Edit
                </Link>
              </Button>
            )}
          </>
        }
      />
      <ListingDetails id={id} withWayBack />
    </div>
  );
}

function filedUnder(
  listing: { subCategory: { name: string } | null; category: { name: string } | null } | undefined,
) {
  if (!listing?.subCategory) return undefined;
  return listing.category
    ? `${listing.subCategory.name} · ${listing.category.name}`
    : listing.subCategory.name;
}
