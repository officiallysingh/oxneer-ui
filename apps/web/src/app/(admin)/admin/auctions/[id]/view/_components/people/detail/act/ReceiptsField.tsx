'use client';

import { useId } from 'react';
import type { FilePlace, StoredFile } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { X } from 'lucide-react';

import Tip from '@/components/common/admin/Tip';
import { FileList } from '@/components/common/files/FileList';
import { FileUpload } from '@/components/common/files/FileUpload';
import { useFileList, useFileUploads } from '@/hooks/useFiles';

import { useReadStepFilesAgain } from '../../../../_hooks/useStepFiles';
import { MOST_RECEIPTS } from '../../../../_lib/act-for-participant';

interface ReceiptsFieldProps {
  /** The files of the participant's step: a receipt is uploaded there before it is named. */
  place: FilePlace;
  /** Whose step it is, for the step's card: it lists the same files and is read again. */
  listedAt: { auctionId: string; participantId: string; stepId: string };
  /** The receipts of this entry, in the order they were added. */
  receiptIds: string[];
  /** The receipts a report of the step named, now or before. Their files stay on its record. */
  reportedIds: readonly string[];
  problem: string | null;
  disabled: boolean;
  onAdd: (fileId: string) => void;
  onRemove: (fileId: string) => void;
}

/**
 * The receipts of a payment recorded for a participant: each is uploaded to the step at once and
 * named when the payment is saved. A receipt taken off again is deleted, unless the stored
 * report names it: that file the backend keeps.
 */
export function ReceiptsField({
  place,
  listedAt,
  receiptIds,
  reportedIds,
  problem,
  disabled,
  onAdd,
  onRemove,
}: ReceiptsFieldProps) {
  const labelId = useId();
  const readCardAgain = useReadStepFilesAgain(
    listedAt.auctionId,
    listedAt.participantId,
    listedAt.stepId,
  );

  const uploads = useFileUploads(place, {
    onUploaded: (written) => {
      if (written.id) onAdd(written.id);
      readCardAgain();
    },
  });
  const stored = useFileList(place);
  const receipts = (stored.files ?? []).filter((file) => receiptIds.includes(file.id ?? ''));
  const isFull = receiptIds.length >= MOST_RECEIPTS;

  const takeOff = (file: StoredFile) => {
    const fileId = file.id ?? '';
    onRemove(fileId);
    if (reportedIds.includes(fileId)) return;
    stored.remove(file, { onSettled: readCardAgain });
  };

  return (
    <div role="group" aria-labelledby={labelId} data-slot="receipts-field" className="space-y-2">
      <p id={labelId} className="text-sm font-medium text-foreground">
        Receipts <span className="font-normal text-muted-foreground">(optional)</span>
      </p>
      {receipts.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border px-3">
          {receipts.map((file) => (
            <li key={file.id} data-slot="receipt" className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <FileList files={[file]} place={place} />
              </div>
              <Tip label="Take off">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  aria-label={`Take off ${file.fileName ?? 'this receipt'}`}
                  disabled={disabled || stored.removingId === file.id}
                  onClick={() => takeOff(file)}
                >
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </Tip>
            </li>
          ))}
        </ul>
      )}
      <FileUpload
        uploads={uploads.uploads}
        onPick={(files, options) => uploads.pick(files, options)}
        onRetry={uploads.retry}
        onDismiss={uploads.dismiss}
        hint={`A picture or a PDF of each receipt, at most ${MOST_RECEIPTS}.`}
        disabled={disabled || isFull}
      />
      {problem && (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
