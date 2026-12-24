/**
 * Uploads on their way, as a screen shows them. A place takes one file after another, so the
 * picked files wait in a line; one that the backend refused stays, with the backend's sentence,
 * until the person tries it again or dismisses it.
 */
import { isApiProblem } from '@oxneer/api';

export type UploadState = 'waiting' | 'uploading' | 'refused';

/** Why a file was not stored, in words. */
export interface Refusal {
  message: string;
  /** What to do about it, where the message does not say. */
  hint: string | null;
  /** Whether the same file may go through on another try. */
  canRetry: boolean;
}

export interface Upload {
  key: string;
  file: File;
  /** An image kept as a document. */
  asDocument: boolean;
  state: UploadState;
  refusal: Refusal | null;
}

export type UploadAction =
  | { type: 'picked'; uploads: Upload[] }
  | { type: 'started'; key: string }
  | { type: 'stored'; key: string }
  | { type: 'refused'; key: string; refusal: Refusal }
  | { type: 'retried'; key: string }
  | { type: 'dismissed'; key: string };

/** What the backend takes at every place that keeps files (setup guide, "A listing's files"). */
export const ACCEPTED_FILES =
  'Pictures (JPEG, PNG, GIF, WebP, HEIC) up to 1 MB. Videos (MP4, WebM, MOV, AVI, MKV) and documents (PDF, DOC, DOCX, RTF, TXT) up to 10 MB.';

let lastKey = 0;

export function newUpload(file: File, asDocument: boolean): Upload {
  lastKey += 1;
  return { key: `upload-${lastKey}`, file, asDocument, state: 'waiting', refusal: null };
}

export function uploadsReducer(uploads: Upload[], action: UploadAction): Upload[] {
  switch (action.type) {
    case 'picked':
      return [...uploads, ...action.uploads];
    case 'started':
      return change(uploads, action.key, { state: 'uploading', refusal: null });
    case 'refused':
      return change(uploads, action.key, { state: 'refused', refusal: action.refusal });
    case 'retried':
      return change(uploads, action.key, { state: 'waiting', refusal: null });
    // A stored file is in the place's list from now on, so it leaves the line.
    case 'stored':
    case 'dismissed':
      return uploads.filter((upload) => upload.key !== action.key);
  }
}

function change(uploads: Upload[], key: string, changes: Partial<Upload>): Upload[] {
  return uploads.map((upload) => (upload.key === key ? { ...upload, ...changes } : upload));
}

/**
 * What to tell the person about a failed upload. The backend's sentence is shown as it comes;
 * only where it changed nothing because of bad timing is the same file offered again.
 */
export function refusalOf(error: unknown): Refusal {
  if (!isApiProblem(error)) {
    return { message: 'The file could not be uploaded.', hint: null, canRetry: true };
  }
  if (error.is('network-error')) {
    return { message: 'The server could not be reached.', hint: null, canRetry: true };
  }
  if (error.is('concurrency-failure-exception', 'optimistic-locking-failure-exception')) {
    return {
      message: 'Something else was saved at the same moment, so this file was not stored.',
      hint: null,
      canRetry: true,
    };
  }
  if (error.is('blob-media-type-not-allowed')) {
    return { message: error.detail, hint: ACCEPTED_FILES, canRetry: false };
  }
  return { message: error.detail, hint: null, canRetry: false };
}
