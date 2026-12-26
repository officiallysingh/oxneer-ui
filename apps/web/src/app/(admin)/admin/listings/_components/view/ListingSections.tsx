'use client';

import { useMemo, type ReactNode } from 'react';
import {
  filesOfListing,
  propertyFilesOfListing,
  type CatalogueValues,
  type Listing,
} from '@oxneer/api';
import { Boxes, FileText, ImageIcon, Info, ListChecks, Lock } from 'lucide-react';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { managedTypeQueries } from '@/app/(admin)/admin/metadata/managed-types/_hooks/managedTypeQueries';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { SectionCard } from '@/components/common/admin/SectionCard';
import { AttrValues } from '@/components/common/attributes/AttrValues';
import { FileList } from '@/components/common/files/FileList';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';
import { fileQueries } from '@/queries/files';

import { useStandingPictureId } from '../../_hooks/useStandingPicture';
import { READ_ONLY_REASON, USED_BY_PUBLISHED_AUCTION } from '../../_lib/listing-actions';
import { otherFilesOf, picturesOf } from '../../_lib/listing-files';
import { ListingPictures } from '../ListingPictures';
import { StockFigures } from '../ListingStock';
import { ListingTags } from '../ListingTags';

/** Why nothing of the listing can be changed any more. Shown for a listing that is read-only for good. */
export function ReadOnlyNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3"
    >
      <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-foreground">{USED_BY_PUBLISHED_AUCTION}</p>
        <p className="text-[13px] text-muted-foreground">{READ_ONLY_REASON}</p>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-foreground">{children}</dd>
    </div>
  );
}

const NONE = <span className="text-muted-foreground">—</span>;

export function DetailsSection({ listing }: { listing: Listing }) {
  return (
    <SectionCard title="Details" icon={Info}>
      <dl className="divide-y divide-border/40">
        <Row label="Description">
          <span className="whitespace-pre-line">{listing.description || NONE}</span>
        </Row>
        <Row label="Sub-category">{listing.subCategory?.name ?? NONE}</Row>
        <Row label="Category">{listing.category?.name ?? NONE}</Row>
        <Row label="Tags">
          {listing.tags.length > 0 ? <ListingTags tags={listing.tags} /> : NONE}
        </Row>
      </dl>
    </SectionCard>
  );
}

/** What is free and what auctions hold. The quantity is set when a listing is created. */
export function StockSection({ listing }: { listing: Listing }) {
  return (
    <SectionCard title="Stock" icon={Boxes}>
      <div className="px-4 py-3">
        <StockFigures stock={listing.quantity} />
      </div>
    </SectionCard>
  );
}

/** The listing's own files, read at their own place: pictures, then videos and documents. */
export function FilesSections({ listing }: { listing: Listing }) {
  const place = useMemo(() => filesOfListing(listing.id), [listing.id]);
  const read = useQuery(fileQueries.list(place));
  const standingId = useStandingPictureId(listing.id, read.data);

  if (read.isError) {
    return (
      <SectionCard title="Pictures, videos and documents" icon={ImageIcon}>
        <ProblemState
          problem={read.error}
          what="files of this listing"
          onRetry={() => void read.refetch()}
        />
      </SectionCard>
    );
  }

  const files = read.data;
  return (
    <>
      <SectionCard title="Pictures" icon={ImageIcon}>
        <div className="px-4 py-3">
          {files ? (
            <ListingPictures place={place} pictures={picturesOf(files)} standingId={standingId} />
          ) : (
            <div
              aria-busy="true"
              aria-label="Loading pictures"
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="aspect-square w-full rounded-md" />
            </div>
          )}
        </div>
      </SectionCard>
      <SectionCard title="Videos and documents" icon={FileText}>
        <div className="px-4">
          {files ? (
            <FileList
              files={otherFilesOf(files)}
              place={place}
              emptyText="No videos or documents yet."
            />
          ) : (
            <div aria-busy="true" aria-label="Loading files" className="space-y-2 py-3">
              <Skeleton className="h-10 w-full" />
            </div>
          )}
        </div>
      </SectionCard>
    </>
  );
}

/** The values the listing was saved with, shown by the fields of the revision they were saved with. */
export function CatalogueSection({ listing }: { listing: Listing }) {
  return (
    <SectionCard title="Catalogue values" icon={ListChecks}>
      <div className="px-4 py-3">
        {listing.catalogueValues ? (
          <SavedValues listingId={listing.id} saved={listing.catalogueValues} />
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">No catalogue values yet.</p>
        )}
      </div>
    </SectionCard>
  );
}

interface SavedValuesProps {
  listingId: string;
  saved: CatalogueValues;
}

function SavedValues({ listingId, saved }: SavedValuesProps) {
  const { viewer } = useSession();
  const fields = useQuery(managedTypeQueries.revision(saved.typeId, saved.revision));
  // The catalogue's name is the type's; who may not read the types sees the values without it.
  const catalogue = useQuery({
    ...managedTypeQueries.detail(saved.typeId),
    enabled: viewer.can(P.managedTypes.read),
  }).data?.data;

  if (fields.isError) {
    return (
      <ProblemState
        problem={fields.error}
        what="fields of the catalogue"
        onRetry={() => void fields.refetch()}
      />
    );
  }
  if (!fields.data) {
    return (
      <div aria-busy="true" aria-label="Loading catalogue values" className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[13px] text-muted-foreground">
        {catalogue ? `${catalogue.name}, revision ${saved.revision}` : `Revision ${saved.revision}`}
        {catalogue?.deleted && ' (deleted)'}: the fields this listing was saved with.
      </p>
      <AttrValues
        definitions={fields.data.properties ?? []}
        values={saved.values}
        filePlace={propertyFilesOfListing(listingId)}
      />
    </div>
  );
}
