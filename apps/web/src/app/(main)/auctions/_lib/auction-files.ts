/**
 * The files an auction shows (participant.md, "Files of the auction"): its own, those of its
 * listings and the document of its terms step, all read at the auction's own address.
 *
 * How a file is shown is the backend's word (`type`), read from the file's content: a picture the
 * auctioneer uploaded as a document is a DOCUMENT, and is listed among the documents.
 */
import type { StoredFile } from '@oxneer/api';

export interface AuctionFiles {
  pictures: StoredFile[];
  videos: StoredFile[];
  documents: StoredFile[];
}

const NO_FILES: AuctionFiles = { pictures: [], videos: [], documents: [] };

/** The files in three groups, each in the order the backend lists them. */
export function groupFiles(files: readonly StoredFile[] | null | undefined): AuctionFiles {
  if (!files) return NO_FILES;
  return {
    pictures: files.filter((file) => file.type === 'IMAGE'),
    videos: files.filter((file) => file.type === 'VIDEO'),
    // A file whose kind the backend does not say can still be downloaded.
    documents: files.filter((file) => file.type !== 'IMAGE' && file.type !== 'VIDEO'),
  };
}

/** What is looked at in the gallery: the pictures, then the videos. */
export function mediaOf(files: AuctionFiles): StoredFile[] {
  return [...files.pictures, ...files.videos];
}

const LISTING_CLASSIFIERS = ['LISTING_FILE', 'LISTING_PROPERTY_FILE'];

/**
 * A word on where a document comes from, for the list that mixes them: the item on offer, or the
 * terms step (an auction has at most one). Nothing for the auction's own files.
 */
export function sourceOf(file: StoredFile): string | null {
  if (LISTING_CLASSIFIERS.includes(file.classifier ?? '')) return 'About the item';
  if (file.classifier === 'WORKFLOW_FILE') return 'Terms';
  return null;
}
