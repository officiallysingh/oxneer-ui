'use client';

import { useState } from 'react';
import { Film, ImageOff } from 'lucide-react';
import { fileContentAddress, type FilePlace, type StoredFile } from '@oxneer/api';
import { cn, Skeleton } from '@oxneer/ui';

import { Picture } from '@/components/common/files/Picture';
import { API_URL } from '@/lib/api';

interface AuctionGalleryProps {
  /** The pictures, then the videos, of the auction and of what it offers. */
  media: StoredFile[];
  place: FilePlace;
  /** What the pictures show, for whoever does not see them: the auction's title. */
  subject: string;
}

const kindInWords = (file: StoredFile) => (file.type === 'VIDEO' ? 'video' : 'picture');

/**
 * The pictures and videos of an auction: one shown large, the others to choose from below it.
 * Nothing at all for an auction without any.
 */
export function AuctionGallery({ media, place, subject }: AuctionGalleryProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (media.length === 0) return null;

  // A file that is gone from the list is not chosen any more: the first one is shown.
  const chosen = media.find((file) => file.id === chosenId) ?? media[0]!;
  const positionOf = (file: StoredFile) => `${media.indexOf(file) + 1} of ${media.length}`;

  return (
    <section data-slot="auction-gallery" aria-label="Pictures and videos">
      <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30">
        <ChosenMedia
          file={chosen}
          address={fileContentAddress(place, chosen.id as string)}
          alt={`${subject}: ${kindInWords(chosen)} ${positionOf(chosen)}`}
        />
      </div>

      {media.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {media.map((file) => (
            <li key={file.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setChosenId(file.id as string)}
                aria-label={`Show ${kindInWords(file)} ${positionOf(file)}`}
                aria-pressed={file === chosen}
                className={cn(
                  'flex h-16 w-20 items-center justify-center overflow-hidden rounded-md border bg-muted/30 outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  file === chosen ? 'border-primary' : 'border-border hover:border-foreground/40',
                )}
              >
                {file.type === 'VIDEO' ? (
                  <Film className="h-5 w-5 text-muted-foreground" aria-hidden />
                ) : (
                  <Picture
                    address={fileContentAddress(place, file.id as string)}
                    alt=""
                    fallback={<NoPicture />}
                    className="h-full w-full"
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NoPicture() {
  return <ImageOff className="h-5 w-5 text-muted-foreground" aria-hidden />;
}

function ChosenMedia({ file, address, alt }: { file: StoredFile; address: string; alt: string }) {
  if (file.type === 'VIDEO') {
    return (
      <video
        key={address}
        controls
        preload="metadata"
        aria-label={alt}
        src={`${API_URL}${address}`}
        className="h-full w-full bg-background object-contain"
      />
    );
  }
  return (
    <Picture
      address={address}
      alt={alt}
      fallback={
        <p className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden />
          This picture could not be loaded.
        </p>
      }
      className="h-full w-full object-contain"
    />
  );
}

/** The gallery's place while the auction's files are read. */
export function AuctionGallerySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading pictures">
      <Skeleton className="aspect-[16/10] w-full rounded-xl" />
    </div>
  );
}
