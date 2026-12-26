'use client';

import { listingThumbnailAddress, type Listing } from '@oxneer/api';
import { Package } from 'lucide-react';
import { cn } from '@oxneer/ui';

import { Picture } from '@/components/common/files/Picture';

interface ListingPictureProps {
  listing: Pick<Listing, 'id' | 'thumbnailId'>;
  /** The size and the corners of the frame. 40 px when left out. */
  className?: string;
}

/**
 * The picture that stands for a listing: the chosen thumbnail, or its first picture. A listing
 * without a picture shows a box.
 */
export function ListingPicture({ listing, className }: ListingPictureProps) {
  // The chosen picture is part of the address, so another choice is another picture to load.
  const address = `${listingThumbnailAddress(listing.id)}?v=${listing.thumbnailId ?? 'first'}`;

  return (
    <div
      data-slot="listing-picture"
      className={cn(
        'grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted',
        className,
      )}
    >
      <Picture
        address={address}
        alt=""
        className="h-full w-full"
        fallback={<Package aria-hidden className="h-4 w-4 text-muted-foreground" />}
      />
    </div>
  );
}
