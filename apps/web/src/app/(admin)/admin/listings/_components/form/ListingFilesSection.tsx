'use client';

import { useState } from 'react';
import { fileContentAddress, MAX_LISTING_FILES, type StoredFile } from '@oxneer/api';
import { Download, Loader2, Star, Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import { FormSection } from '@/components/common/admin/FormSection';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { FileList, FileListSkeleton } from '@/components/common/files/FileList';
import { FileUpload } from '@/components/common/files/FileUpload';
import { API_URL } from '@/lib/api';

import type { ActBeside } from '../../_hooks/useListingEdit';
import { useListingFiles } from '../../_hooks/useListingFiles';
import { otherFilesOf, picturesOf } from '../../_lib/listing-files';
import { ListingPictures } from '../ListingPictures';

interface ListingFilesSectionProps {
  listingId: string;
  /** Runs a change of the listing beside its forms. */
  actBeside: ActBeside;
  /** A form of the page saves or takes a new version: the files wait. */
  waits: boolean;
}

/**
 * The listing's pictures, videos and documents. They are no part of a form: a file is the
 * listing's as soon as it is uploaded and gone as soon as it is deleted, with no save button.
 */
export function ListingFilesSection({ listingId, actBeside, waits }: ListingFilesSectionProps) {
  const listing = useListingFiles(listingId, actBeside);
  const [deleting, setDeleting] = useState<StoredFile | null>(null);
  const { files, place } = listing;

  return (
    <FormSection
      id="listing-files"
      title="Pictures, videos and documents"
      description="Each file is the listing's as soon as it is uploaded: nothing has to be saved. The thumbnail stands for the listing in lists and in an auction."
    >
      {listing.problem && !files && (
        <ProblemState
          problem={listing.problem}
          what="files of this listing"
          onRetry={listing.reload}
        />
      )}
      {listing.isLoading && <FileListSkeleton rows={2} />}
      {files && (
        <>
          <FileUpload
            uploads={listing.uploads.uploads}
            onPick={listing.uploads.pick}
            onRetry={listing.uploads.retry}
            onDismiss={listing.uploads.dismiss}
            offerAsDocument
            disabled={listing.isFull || waits}
          />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Pictures</h3>
            <ListingPictures
              place={place}
              pictures={picturesOf(files)}
              standingId={listing.standingId}
              iconsOf={(picture) => (
                <PictureIcons
                  name={picture.fileName ?? 'picture'}
                  contentAddress={fileContentAddress(place, picture.id as string)}
                  isDeleting={listing.removingId === picture.id}
                  disabled={waits}
                  onDelete={() => setDeleting(picture)}
                />
              )}
              actionOf={(picture) =>
                picture.id !== listing.standingId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 w-full px-2 text-[13px]"
                    aria-label={`Use ${picture.fileName ?? 'this picture'} as the thumbnail`}
                    onClick={() => void listing.chooseThumbnail(picture)}
                    disabled={waits || listing.choosingId === picture.id}
                  >
                    {listing.choosingId === picture.id ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : (
                      // The words alone fit a phone's two columns.
                      <Star className="hidden sm:block" aria-hidden />
                    )}
                    Use as thumbnail
                  </Button>
                )
              }
            />
            <p className="text-[13px] text-muted-foreground">
              Until a thumbnail is chosen, the first picture uploaded stands for the listing.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">Videos and documents</h3>
            <FileList
              files={otherFilesOf(files)}
              place={place}
              canDelete={() => !waits}
              onDelete={(file) => void listing.remove(file)}
              deletingId={listing.removingId}
              emptyText="No videos or documents yet."
            />
          </div>
          <p className="text-[13px] tabular-nums text-muted-foreground">
            {files.length} of {MAX_LISTING_FILES} files.
            {listing.isFull && ' Delete one to add another.'}
          </p>
        </>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.fileName ?? 'this picture'}?`}
        description={
          deleting?.id === listing.standingId
            ? 'The picture is deleted for good. It is the thumbnail: the first of the remaining pictures stands for the listing afterwards.'
            : 'The picture is deleted for good.'
        }
        onConfirm={() => {
          if (deleting) void listing.remove(deleting);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </FormSection>
  );
}

interface PictureIconsProps {
  name: string;
  contentAddress: string;
  isDeleting: boolean;
  disabled: boolean;
  onDelete: () => void;
}

/** Beside a picture's name: download it, delete it. */
function PictureIcons({ name, contentAddress, isDeleting, disabled, onDelete }: PictureIconsProps) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Tip label="Download">
        <Button asChild variant="ghost" size="icon" className="h-9 w-9">
          <a href={`${API_URL}${contentAddress}`} download={name} aria-label={`Download ${name}`}>
            <Download aria-hidden />
          </a>
        </Button>
      </Tip>
      <Tip label="Delete">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground"
          aria-label={`Delete ${name}`}
          onClick={onDelete}
          disabled={disabled || isDeleting}
        >
          {isDeleting ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
        </Button>
      </Tip>
    </div>
  );
}
