'use client';

import type { ReactNode } from 'react';
import {
  fileContentAddress,
  filesOfListing,
  propertyFilesOfListing,
  type CatalogueValues,
  type Listing,
  type StoredFile,
} from '@oxneer/api';
import { Boxes, FileText, ImageIcon, Info, ListChecks, Lock } from 'lucide-react';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { managedTypeQueries } from '@/app/(admin)/admin/metadata/managed-types/_hooks/managedTypeQueries';
import { Pill } from '@/components/common/admin/Pill';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { SectionCard } from '@/components/common/admin/SectionCard';
import { AttrValues } from '@/components/common/attributes/AttrValues';
import { FileList } from '@/components/common/files/FileList';
import { Picture } from '@/components/common/files/Picture';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';

import { listingQueries } from '../../_hooks/listingQueries';
import { READ_ONLY_REASON, USED_BY_PUBLISHED_AUCTION } from '../../_lib/listing-actions';
import { otherFilesOf, picturesOf, standingPictureId } from '../../_lib/listing-files';
import { HELD_KINDS, heldOf, totalOf } from '../../_lib/stock';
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
  const stock = listing.quantity;

  return (
    <SectionCard title="Stock" icon={Boxes}>
      {/* Four across only where the card itself has the room: beside the details and in a dialog it has not. */}
      <div className="@container space-y-3 px-4 py-3">
        <dl className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
          <StockFigure
            label="Available"
            quantity={stock.available}
            meaning="No auction holds it."
          />
          {HELD_KINDS.map(({ kind, label, meaning }) => (
            <StockFigure
              key={kind}
              label={label}
              quantity={heldOf(stock, kind)}
              meaning={meaning}
            />
          ))}
        </dl>
        <p className="text-[13px] text-muted-foreground">
          {totalOf(stock)} in all. The quantity is set when a listing is created and is not changed
          afterwards.
        </p>
      </div>
    </SectionCard>
  );
}

interface StockFigureProps {
  label: string;
  quantity: number;
  meaning: string;
}

function StockFigure({ label, quantity, meaning }: StockFigureProps) {
  return (
    <div className="rounded-lg border border-border px-3 py-2.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="font-display text-xl font-semibold tabular-nums text-foreground">
        {quantity}
      </dd>
      <dd className="text-xs text-muted-foreground">{meaning}</dd>
    </div>
  );
}

/** The listing's own files, read from their own address: pictures, then videos and documents. */
export function FilesSections({ listing }: { listing: Listing }) {
  const read = useQuery(listingQueries.files(listing.id));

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
            <Pictures
              listingId={listing.id}
              pictures={picturesOf(files)}
              standingId={standingPictureId(files, listing.thumbnailId)}
            />
          ) : (
            <div
              aria-busy="true"
              aria-label="Loading pictures"
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="aspect-square w-full rounded-lg" />
            </div>
          )}
        </div>
      </SectionCard>
      <SectionCard title="Videos and documents" icon={FileText}>
        <div className="px-4">
          {files ? (
            <FileList
              files={otherFilesOf(files)}
              place={filesOfListing(listing.id)}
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

interface PicturesProps {
  listingId: string;
  pictures: StoredFile[];
  /** The picture that stands for the listing in lists and in an auction. */
  standingId: string | null;
}

function Pictures({ listingId, pictures, standingId }: PicturesProps) {
  if (pictures.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No pictures yet.</p>;
  }
  const place = filesOfListing(listingId);

  return (
    <ul aria-label="Pictures" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {pictures.map((picture) => (
        <li key={picture.id} className="space-y-1.5">
          <div className="relative grid aspect-square place-items-center overflow-hidden rounded-lg border border-border bg-muted">
            <Picture
              address={picture.id ? fileContentAddress(place, picture.id) : null}
              alt={picture.fileName ?? 'Picture of the listing'}
              className="h-full w-full"
              fallback={<ImageIcon aria-hidden className="h-6 w-6 text-muted-foreground" />}
            />
            {picture.id === standingId && (
              <Pill tone="info" className="absolute left-2 top-2">
                Thumbnail
              </Pill>
            )}
          </div>
          <p
            className="truncate text-xs text-muted-foreground"
            title={picture.fileName ?? undefined}
          >
            {picture.fileName}
          </p>
        </li>
      ))}
    </ul>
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
