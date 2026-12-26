'use client';

import type { ReactNode } from 'react';
import { fileContentAddress, type FilePlace, type StoredFile } from '@oxneer/api';
import { ImageIcon } from 'lucide-react';

import { Pill } from '@/components/common/admin/Pill';
import { Picture } from '@/components/common/files/Picture';

interface ListingPicturesProps {
  /** Where the pictures are read at. */
  place: FilePlace;
  pictures: StoredFile[];
  /** The picture that stands for the listing in lists and in an auction. */
  standingId: string | null;
  /** The small buttons beside a picture's name. Left out: the pictures are only shown. */
  iconsOf?: (picture: StoredFile) => ReactNode;
  /** What stands under a picture, across its width. */
  actionOf?: (picture: StoredFile) => ReactNode;
}

/** The pictures of a listing, the one that stands for it marked "Thumbnail". */
export function ListingPictures({
  place,
  pictures,
  standingId,
  iconsOf,
  actionOf,
}: ListingPicturesProps) {
  if (pictures.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No pictures yet.</p>;
  }

  return (
    <ul aria-label="Pictures" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {pictures.map((picture) => (
        <li key={picture.id} className="min-w-0 space-y-1.5">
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
          <div className="flex min-h-9 items-center gap-1">
            <p
              className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
              title={picture.fileName ?? undefined}
            >
              {picture.fileName}
            </p>
            {iconsOf?.(picture)}
          </div>
          {actionOf?.(picture)}
        </li>
      ))}
    </ul>
  );
}
