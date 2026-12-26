'use client';

import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import { fileContentAddress, type FilePlace, type StoredFile } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { hasText, readRichText } from '@/components/common/auction/rich-text';
import { RichText } from '@/components/common/auction/RichText';
import { DateTime } from '@/components/common/DateTime';
import { API_URL } from '@/lib/api';

import type { ChecklistStep } from '../../_lib/step-checklist';
import { termsOf } from '../../_lib/step-progress';

interface TermsStepProps {
  entry: ChecklistStep;
  /** The auction's documents as far as they are read: the terms' document is named from there. */
  documents: readonly StoredFile[];
  /** The place the auction's files are downloaded from. */
  place: FilePlace;
  zone: string;
}

/**
 * The terms of an auction: their text, their document to download, or both, for everyone to read.
 * Whoever takes part accepts them with one button (`AcceptTerms`), once: an acceptance cannot be
 * taken back.
 */
export function TermsStep({ entry, documents, place, zone }: TermsStepProps) {
  const { text, documentId } = termsOf(entry.step);
  const isWritten = hasText(readRichText(text));

  return (
    <div data-slot="terms-step" className="space-y-4">
      {isWritten && (
        <div
          data-slot="terms-text"
          role="region"
          aria-label="The terms"
          // It scrolls, so the keyboard must reach it.
          tabIndex={0}
          className="max-h-[38vh] overflow-y-auto sm:max-h-[45vh] rounded-lg border border-border bg-muted/30 p-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RichText html={text} />
        </div>
      )}
      {documentId && (
        <TermsDocument
          file={documents.find((document) => document.id === documentId) ?? null}
          address={fileContentAddress(place, documentId)}
          isAlone={!isWritten}
        />
      )}
      <Acceptance entry={entry} zone={zone} />
    </div>
  );
}

interface TermsDocumentProps {
  /** The document as the auction's files name it, or null until they are read. */
  file: StoredFile | null;
  address: string;
  /** The terms are in the document alone: nothing of them is written on the page. */
  isAlone: boolean;
}

function TermsDocument({ file, address, isAlone }: TermsDocumentProps) {
  const name = file?.fileName ?? 'the terms';

  return (
    <div
      data-slot="terms-document"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3"
    >
      <p className="min-w-0 text-sm text-muted-foreground">
        {isAlone
          ? 'The terms are in a document. Download and read it before you accept.'
          : 'The terms as a document.'}
      </p>
      <Button asChild variant="outline" size="sm">
        <a href={`${API_URL}${address}`} download={file?.fileName ?? true}>
          <Download aria-hidden />
          <span className="max-w-48 truncate">Download {name}</span>
        </a>
      </Button>
    </div>
  );
}

/** That the terms are accepted, or what accepting them means. Nothing for someone who only reads them. */
function Acceptance({ entry, zone }: Pick<TermsStepProps, 'entry' | 'zone'>) {
  if (entry.state === 'COMPLETED') {
    return (
      <p data-slot="terms-accepted" className="flex items-start gap-2 text-sm text-success">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          You accepted these terms
          {entry.progress?.updatedAt && (
            <>
              {' on '}
              <DateTime value={entry.progress.updatedAt} auctionZone={zone} />
            </>
          )}
          . An acceptance stays as it is.
        </span>
      </p>
    );
  }
  if (entry.work.how !== 'COMPLETE') return null;

  return (
    <p className="text-sm text-muted-foreground">
      By accepting you agree to these terms. An acceptance cannot be taken back.
    </p>
  );
}

interface AcceptTermsProps {
  onAccept: () => void;
  isSending: boolean;
}

/** The one thing to do with terms. It stands in the dialog's foot, in reach under long terms. */
export function AcceptTerms({ onAccept, isSending }: AcceptTermsProps) {
  return (
    <Button onClick={onAccept} disabled={isSending}>
      {isSending && <Loader2 className="animate-spin" aria-hidden />}
      {isSending ? 'Accepting…' : 'I accept'}
    </Button>
  );
}
