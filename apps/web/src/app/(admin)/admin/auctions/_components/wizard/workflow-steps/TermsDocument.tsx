'use client';

import { useEffect, useMemo } from 'react';
import { workflowFilesOfAuction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { FileList, FileListSkeleton } from '@/components/common/files/FileList';
import { FileUpload } from '@/components/common/files/FileUpload';
import { useFileUploads } from '@/hooks/useFiles';
import { fileQueries } from '@/queries/files';

import { useAuctionSetup } from '../../../_context';
import { ListNotRead } from '../ui/ListNotRead';

/** What the brief gives for the terms. What a file really is, the backend reads from its content. */
const TERMS_FILES = 'A document: PDF, DOC, DOCX, RTF or TXT, up to 10 MB.';
const TERMS_FILE_TYPES = '.pdf,.doc,.docx,.rtf,.txt';

/** The uploaded document, by its name, with a download. */
function HeldDocument({ documentId }: { documentId: string }) {
  const { auctionId } = useAuctionSetup();
  const place = useMemo(() => workflowFilesOfAuction(auctionId), [auctionId]);
  const document = useQuery(fileQueries.one(place, documentId));

  if (document.isPending) return <FileListSkeleton rows={1} />;
  if (document.error) {
    return <ListNotRead what="The document" onReadAgain={() => void document.refetch()} />;
  }
  return <FileList files={[document.data]} place={place} />;
}

/**
 * The terms as a document. It is uploaded as soon as it is picked, and belongs to no step until
 * the step is saved with it: an upload that is given up is cleared away by the platform. Picking
 * another one replaces it; the step's save then deletes the document it held before.
 */
export function TermsDocument({
  documentId,
  onChange,
  onUploadingChange,
}: {
  /** The uploaded document the step names; empty for none yet. */
  documentId: string;
  onChange: (documentId: string) => void;
  /** Told while a file is on its way: the step is saved once it is stored. */
  onUploadingChange: (isUploading: boolean) => void;
}) {
  const { auctionId, saving, takeVersion, setFilesChanging } = useAuctionSetup();
  const place = useMemo(() => workflowFilesOfAuction(auctionId), [auctionId]);
  // An upload answers the setup's next version, which the step's save has to send.
  const uploads = useFileUploads(place, {
    onVersion: takeVersion,
    onUploaded: (stored) => {
      if (stored.id) onChange(stored.id);
    },
  });

  const { isUploading } = uploads;
  useEffect(() => {
    setFilesChanging(isUploading);
    onUploadingChange(isUploading);
    return () => {
      setFilesChanging(false);
      onUploadingChange(false);
    };
  }, [isUploading, setFilesChanging, onUploadingChange]);

  return (
    <div className="space-y-2">
      {documentId !== '' && <HeldDocument documentId={documentId} />}
      <FileUpload
        uploads={uploads.uploads}
        onPick={uploads.pick}
        onRetry={uploads.retry}
        onDismiss={uploads.dismiss}
        hint={documentId === '' ? TERMS_FILES : `Another file replaces this one. ${TERMS_FILES}`}
        accept={TERMS_FILE_TYPES}
        multiple={false}
        // Of two changes of one auction sent at the same moment the backend can refuse one.
        disabled={saving || isUploading}
      />
    </div>
  );
}
