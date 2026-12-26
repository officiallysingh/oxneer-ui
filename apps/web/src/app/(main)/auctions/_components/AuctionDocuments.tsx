'use client';

import type { FilePlace, StoredFile } from '@oxneer/api';

import { FileList } from '@/components/common/files/FileList';

import { sourceOf } from '../_lib/auction-files';
import { NotRead } from './NotRead';

interface AuctionDocumentsProps {
  documents: StoredFile[];
  place: FilePlace;
}

/**
 * The documents to download: the auction's own, those about its items, and its terms.
 * A picture the auctioneer added as a document is one of them. Nothing for an auction without any.
 */
export function AuctionDocuments({ documents, place }: AuctionDocumentsProps) {
  if (documents.length === 0) return null;

  return (
    <section data-slot="auction-documents" aria-labelledby="auction-documents">
      <h2 id="auction-documents" className="font-display text-xl font-semibold text-foreground">
        Documents
      </h2>
      <div className="mt-2">
        <FileList files={documents} place={place} noteOf={sourceOf} />
      </div>
    </section>
  );
}

/** The files could not be read. The auction itself is on the page, so this is said in its place. */
export function AuctionFilesProblem({ onRetry }: { onRetry: () => void }) {
  return (
    <NotRead slot="auction-files-problem" onRetry={onRetry}>
      The pictures and documents of this auction could not be read.
    </NotRead>
  );
}
