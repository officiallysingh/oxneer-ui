/**
 * The auction's own files: its pictures, videos and documents (brief B1; setup guide, "Files of
 * the auction and of its workflow"). The auction's list of files also holds what it shows of
 * others, its listings' files and the document of its terms step, which are changed where they
 * belong.
 */
import type { FileKind, StoredFile } from '@oxneer/api';

/** How many files of its own an auction takes (`auction-files-limit-reached` beyond). */
export const MAX_AUCTION_FILES = 50;

/** What the backend names a file that was uploaded to the auction itself. */
const OWN_FILE = 'AUCTION_FILE';

export function ownFilesOf(files: readonly StoredFile[] | undefined): StoredFile[] {
  return (files ?? []).filter((file) => file.classifier === OWN_FILE);
}

export interface FileGroup {
  kind: FileKind;
  title: string;
  files: StoredFile[];
}

const GROUPS: readonly { kind: FileKind; title: string }[] = [
  { kind: 'IMAGE', title: 'Pictures' },
  { kind: 'VIDEO', title: 'Videos' },
  { kind: 'DOCUMENT', title: 'Documents' },
];

/**
 * The files by what the backend read each as, in the order the screen shows the groups. A group
 * without a file is left out.
 */
export function groupsOf(files: readonly StoredFile[]): FileGroup[] {
  return GROUPS.map((group) => ({
    ...group,
    files: files.filter((file) => file.type === group.kind),
  })).filter((group) => group.files.length > 0);
}

/** How many more files the auction takes. */
export function roomLeft(ownFiles: readonly StoredFile[]): number {
  return Math.max(0, MAX_AUCTION_FILES - ownFiles.length);
}
