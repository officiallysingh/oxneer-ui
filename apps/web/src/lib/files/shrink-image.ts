/**
 * Makes a picture fit a size limit before it is sent. A profile picture may be 100 KB and a
 * cancelled cheque 300 KB, as JPEG, PNG or WebP; a phone's photo is many times that. The picture
 * is drawn smaller on a canvas and written as a JPEG, at a lower quality and then at a smaller
 * size, until it fits.
 */

export const PROFILE_PICTURE_MAX_BYTES = 100 * 1024;
export const CANCELLED_CHEQUE_MAX_BYTES = 300 * 1024;

/** What the backend takes for a profile picture and a cancelled cheque. */
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** For a file input's `accept`. */
export const PICTURE_ACCEPT = PICTURE_TYPES.join(',');

/** No picture is drawn with a longer side than this: more is not seen at the sizes they are shown. */
const LONGEST_SIDE = 1600;
/** Below this the picture is no longer worth showing; it is refused instead. */
const SHORTEST_USEFUL_SIDE = 96;
const QUALITIES = [0.85, 0.7, 0.55];
/** Each round the sides shrink to this share of the round before. */
const SHRINK_BY = 0.75;

export class PictureNotShrinkableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PictureNotShrinkableError';
  }
}

/** One way to write the picture: its size on the canvas and the JPEG quality. */
export interface ShrinkAttempt {
  width: number;
  height: number;
  quality: number;
}

/**
 * The attempts for a picture of this size, the best-looking first. The first that fits the limit
 * is taken.
 */
export function shrinkAttempts(width: number, height: number): ShrinkAttempt[] {
  const attempts: ShrinkAttempt[] = [];
  const longest = Math.max(width, height);
  let scale = Math.min(1, LONGEST_SIDE / longest);

  while (longest * scale >= SHORTEST_USEFUL_SIDE) {
    for (const quality of QUALITIES) {
      attempts.push({
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
        quality,
      });
    }
    scale *= SHRINK_BY;
  }
  return attempts;
}

function isAcceptedPicture(file: File): boolean {
  return (PICTURE_TYPES as readonly string[]).includes(file.type);
}

/**
 * The picture as a file of at most `maxBytes`. One that already fits and is of an accepted type
 * is given back untouched. Throws `PictureNotShrinkableError` for a file that is no picture, and
 * for one that does not fit even at its smallest.
 */
export async function shrinkImage(file: File, maxBytes: number): Promise<File> {
  if (isAcceptedPicture(file) && file.size <= maxBytes) return file;

  const picture = await decode(file);
  try {
    for (const attempt of shrinkAttempts(picture.width, picture.height)) {
      const written = await writeJpeg(picture, attempt);
      if (written.size <= maxBytes)
        return new File([written], jpegNameOf(file.name), { type: written.type });
    }
  } finally {
    picture.close();
  }
  throw new PictureNotShrinkableError(
    'This picture could not be made small enough. Choose another one.',
  );
}

async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    throw new PictureNotShrinkableError('This file is not a picture that can be read.');
  }
}

function writeJpeg(picture: ImageBitmap, { width, height, quality }: ShrinkAttempt): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new PictureNotShrinkableError('This browser cannot resize pictures.');

  // A JPEG has no transparency: what was see-through becomes white, not black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.drawImage(picture, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new PictureNotShrinkableError('The picture could not be written.')),
      'image/jpeg',
      quality,
    );
  });
}

function jpegNameOf(name: string): string {
  return `${name.replace(/\.[^.]+$/, '')}.jpg`;
}

/** The file as a data URL, which is how a request carries a profile picture or a cheque. */
export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}
