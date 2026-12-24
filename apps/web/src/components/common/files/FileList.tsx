'use client';

import { useState } from 'react';
import {
  Download,
  FileText,
  Film,
  ImageIcon,
  Loader2,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { fileContentAddress, type FileKind, type FilePlace, type StoredFile } from '@oxneer/api';
import { Button, Skeleton } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import Tip from '@/components/common/admin/Tip';
import { API_URL } from '@/lib/api';
import { formatStoredSize } from '@/lib/files/file-size';

import { Picture } from './Picture';

interface FileListProps {
  files: StoredFile[];
  /** The place the files are read at: their content is downloaded from there. */
  place: FilePlace;
  /** Which files can be deleted here. Left out: none, the list is read-only. */
  canDelete?: (file: StoredFile) => boolean;
  onDelete?: (file: StoredFile) => void;
  /** The file whose delete is on its way. */
  deletingId?: string | null;
  /** A word on where a file comes from ("From the listing"), where the list mixes sources. */
  noteOf?: (file: StoredFile) => string | null;
  emptyText?: string;
}

const KIND: Record<FileKind, { label: string; icon: LucideIcon }> = {
  IMAGE: { label: 'Picture', icon: ImageIcon },
  VIDEO: { label: 'Video', icon: Film },
  DOCUMENT: { label: 'Document', icon: FileText },
};

/** The files of a place: what each is, a way to download it and, where allowed, to delete it. */
export function FileList({
  files,
  place,
  canDelete,
  onDelete,
  deletingId = null,
  noteOf,
  emptyText = 'No files yet.',
}: FileListProps) {
  const [asking, setAsking] = useState<StoredFile | null>(null);

  if (files.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }

  function confirmDelete() {
    if (asking) onDelete?.(asking);
    setAsking(null);
  }

  return (
    <>
      <ul data-slot="file-list" className="divide-y divide-border">
        {files.map((file) => (
          <FileRow
            key={file.id}
            file={file}
            place={place}
            note={noteOf?.(file) ?? null}
            isDeleting={deletingId === file.id}
            onAskDelete={onDelete && canDelete?.(file) ? () => setAsking(file) : undefined}
          />
        ))}
      </ul>
      <ConfirmDialog
        open={asking !== null}
        title={`Delete ${nameOf(asking)}?`}
        description="The file is deleted for good."
        onConfirm={confirmDelete}
        onCancel={() => setAsking(null)}
      />
    </>
  );
}

function nameOf(file: StoredFile | null): string {
  return file?.fileName ?? 'this file';
}

interface FileRowProps {
  file: StoredFile;
  place: FilePlace;
  note: string | null;
  isDeleting: boolean;
  onAskDelete?: () => void;
}

function FileRow({ file, place, note, isDeleting, onAskDelete }: FileRowProps) {
  const kind = KIND[file.type ?? 'DOCUMENT'];
  const Icon = kind.icon;
  const name = nameOf(file);
  const contentAddress = fileContentAddress(place, file.id as string);
  // What the backend read the file as, never what its name suggests.
  const facts = [kind.label, file.mediaType, formatStoredSize(file.size), note].filter(Boolean);
  const icon = <Icon className="h-5 w-5 text-muted-foreground" aria-hidden />;

  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/30">
        {file.type === 'IMAGE' ? (
          <Picture address={contentAddress} alt="" fallback={icon} className="h-full w-full" />
        ) : (
          icon
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground" title={name}>
          {name}
        </p>
        <p className="truncate text-xs text-muted-foreground">{facts.join(' · ')}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Tip label="Download">
          <Button asChild variant="ghost" size="icon" className="h-9 w-9">
            <a href={`${API_URL}${contentAddress}`} download={name} aria-label={`Download ${name}`}>
              <Download className="h-4 w-4" aria-hidden />
            </a>
          </Button>
        </Tip>
        {onAskDelete && (
          <Tip label="Delete">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-muted-foreground hover:text-destructive"
              aria-label={`Delete ${name}`}
              disabled={isDeleting}
              onClick={onAskDelete}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden />
              )}
            </Button>
          </Tip>
        )}
      </div>
    </li>
  );
}

/** The list while it is read: rows of the same height as the real ones. */
export function FileListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul aria-hidden className="divide-y divide-border">
      {Array.from({ length: rows }, (_, row) => (
        <li key={row} className="flex items-center gap-3 py-2.5">
          <Skeleton className="h-10 w-10 rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </li>
      ))}
    </ul>
  );
}
