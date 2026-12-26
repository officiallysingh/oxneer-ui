'use client';

import { RefreshCw } from 'lucide-react';
import type { FilePlace, StoredFile } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { FileList } from '@/components/common/files/FileList';

import { sourceOf } from '../_lib/auction-files';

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
    <div
      data-slot="auction-files-problem"
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3"
    >
      <p className="text-sm text-muted-foreground">
        The pictures and documents of this auction could not be read.
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </div>
  );
}
