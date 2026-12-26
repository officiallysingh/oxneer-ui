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

/**
 * The id of the picture that stands for the listing: the chosen one, or the first uploaded when
 * none was chosen (the backend lists the files the oldest first). Null without a picture.
 */
export function standingPictureId(
  files: readonly StoredFile[],
  chosenId: string | null,
): string | null {
  const pictures = picturesOf(files);
  const chosen = pictures.find((picture) => picture.id === chosenId);
  return chosen?.id ?? pictures[0]?.id ?? null;
}
