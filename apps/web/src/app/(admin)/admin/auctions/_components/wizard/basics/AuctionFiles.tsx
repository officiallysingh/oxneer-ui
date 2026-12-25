'use client';

import { useEffect, useId, useMemo } from 'react';
import { filesOfAuction, type FilePlace, type StoredFile } from '@oxneer/api';

import { FileList, FileListSkeleton } from '@/components/common/files/FileList';
import { FileUpload } from '@/components/common/files/FileUpload';
import { useFileList, useFileUploads } from '@/hooks/useFiles';

import { useAuctionSetupIfCreated, type AuctionSetup } from '../../../_context';
import {
  MAX_AUCTION_FILES,
  groupsOf,
  ownFilesOf,
  roomLeft,
  type FileGroup,
} from '../../../_lib/wizard/auctionFiles';
import { ListNotRead } from '../ui/ListNotRead';
import { WizardRow } from '../ui/wizard-ui';

/**
 * The auction's pictures, videos and documents. They are no part of the form: each file is the
 * auction's as soon as it is uploaded and gone as soon as it is deleted, with no save button.
 */
export function AuctionFilesRow() {
  const setup = useAuctionSetupIfCreated();

  return (
    <WizardRow
      id="auctionFiles"
      label="Images and documents"
      description="Optional. Photos of the item, a video, an inspection report. Everyone who sees the auction sees them."
    >
      {setup ? (
        <AuctionFiles setup={setup} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Files can be added once the auction is saved: save this screen first, then come back.
        </p>
      )}
    </WizardRow>
  );
}

function AuctionFiles({ setup }: { setup: AuctionSetup }) {
  const { auctionId, frozen, saving, takeVersion, setFilesChanging } = setup;
  const place = useMemo(() => filesOfAuction(auctionId), [auctionId]);
  // An upload and a delete each answer the setup's next version, which the next save has to send.
  const list = useFileList(place, { onVersion: takeVersion });
  const uploads = useFileUploads(place, { onVersion: takeVersion });

  const isChanging = uploads.isUploading || list.removingId !== null;
  useEffect(() => {
    setFilesChanging(isChanging);
    return () => setFilesChanging(false);
  }, [isChanging, setFilesChanging]);

  if (list.isLoading) return <FileListSkeleton rows={2} />;
  if (list.problem) return <ListNotRead what="The files" onReadAgain={() => void list.reload()} />;

  const ownFiles = ownFilesOf(list.files);
  const isFull = roomLeft(ownFiles) === 0;

  return (
    <div className="space-y-3">
      {!frozen && (
        <FileUpload
          uploads={uploads.uploads}
          onPick={uploads.pick}
          onRetry={uploads.retry}
          onDismiss={uploads.dismiss}
          offerAsDocument
          // Of two changes of one auction sent at the same moment the backend can refuse one.
          disabled={isFull || saving}
        />
      )}
      <OwnFiles
        files={ownFiles}
        place={place}
        emptyText={frozen ? 'No files were added.' : 'No files yet.'}
        // Like an upload, a delete waits for a save that is on its way.
        onDelete={frozen || saving ? undefined : list.remove}
        deletingId={list.removingId}
      />
      {!frozen && (
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {ownFiles.length} of {MAX_AUCTION_FILES} files.{isFull && ' Delete one to add another.'}
        </p>
      )}
    </div>
  );
}

interface OwnFilesProps {
  files: StoredFile[];
  place: FilePlace;
  emptyText: string;
  /** Left out: the files are only shown. */
  onDelete?: (file: StoredFile) => void;
  deletingId: string | null;
}

/** The files in their groups: pictures, videos, documents. */
function OwnFiles({ files, place, emptyText, onDelete, deletingId }: OwnFilesProps) {
  if (files.length === 0) return <FileList files={[]} place={place} emptyText={emptyText} />;

  return (
    <div className="space-y-3">
      {groupsOf(files).map((group) => (
        <FileGroupList
          key={group.kind}
          group={group}
          place={place}
          onDelete={onDelete}
          deletingId={deletingId}
        />
      ))}
    </div>
  );
}

interface FileGroupListProps {
  group: FileGroup;
  place: FilePlace;
  onDelete?: (file: StoredFile) => void;
  deletingId: string | null;
}

function FileGroupList({ group, place, onDelete, deletingId }: FileGroupListProps) {
  const titleId = useId();

  return (
    <div role="group" aria-labelledby={titleId}>
      <p
        id={titleId}
        className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
      >
        {group.title} <span className="tabular-nums">({group.files.length})</span>
      </p>
      <FileList
        files={group.files}
        place={place}
        canDelete={onDelete ? () => true : undefined}
        onDelete={onDelete}
        deletingId={deletingId}
      />
    </div>
  );
}
