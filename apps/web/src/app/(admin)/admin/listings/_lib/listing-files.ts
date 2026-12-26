/** The files of a listing, as its screens sort them. */
import type { StoredFile } from '@oxneer/api';

/** The pictures: what the gallery shows and what a thumbnail is chosen among. */
export function picturesOf(files: readonly StoredFile[]): StoredFile[] {
  return files.filter((file) => file.type === 'IMAGE');
}

/** Videos and documents. A picture kept as a document is one of them. */
export function otherFilesOf(files: readonly StoredFile[]): StoredFile[] {
  return files.filter((file) => file.type !== 'IMAGE');
}

/** How many more files the listing takes. */
export function roomLeft(files: readonly StoredFile[], most: number): number {
  return Math.max(0, most - files.length);
}
