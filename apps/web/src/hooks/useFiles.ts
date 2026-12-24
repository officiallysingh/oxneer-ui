/** Uploading to, listing and deleting at a place that keeps files (an auction, a listing, a step). */
import { useCallback, useReducer, useRef } from 'react';
import {
  deleteFile,
  isApiProblem,
  uploadFile,
  type FilePlace,
  type StoredFile,
  type Written,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { newUpload, refusalOf, uploadsReducer, type Upload } from '@/lib/files/uploads';
import { isRoutedProblem } from '@/lib/problem-routing';
import { fileQueries } from '@/queries/files';

export interface FileChangeOptions {
  /**
   * Called with the next version of the auction the place belongs to, after an upload or a
   * delete: each counts as a change of the auction, so its form has to send this `If-Match` next.
   */
  onVersion?: (etag: string) => void;
}

export interface FileUploads {
  /** The files on their way and the refused ones, in the order they were picked. */
  uploads: Upload[];
  pick: (files: File[], options?: { asDocument?: boolean }) => void;
  /** Sends a refused file once more. */
  retry: (key: string) => void;
  dismiss: (key: string) => void;
  isUploading: boolean;
}

/**
 * Uploads picked files to a place, one after another: of two sent to one auction at the same
 * moment the backend can refuse one. A refused file stays in the line with the reason.
 */
export function useFileUploads(
  place: FilePlace,
  { onVersion, onUploaded }: FileChangeOptions & { onUploaded?: (written: Written) => void } = {},
): FileUploads {
  const client = useQueryClient();
  const [uploads, dispatch] = useReducer(uploadsReducer, []);
  /** The upload before this one: the next starts when it has ended, whichever way. */
  const line = useRef<Promise<void>>(Promise.resolve());

  const upload = useMutation({
    mutationFn: ({ file, asDocument }: Upload) => uploadFile(api, place, file, { asDocument }),
    // Bad timing is told at the file, with "Try again", not by the app's general notice.
    meta: { handles: ['concurrency-failure-exception', 'optimistic-locking-failure-exception'] },
  });
  const { mutateAsync } = upload;

  const send = useCallback(
    async (waiting: Upload) => {
      dispatch({ type: 'started', key: waiting.key });
      try {
        const written = await mutateAsync(waiting);
        dispatch({ type: 'stored', key: waiting.key });
        if (written.etag) onVersion?.(written.etag);
        onUploaded?.(written);
        await client.invalidateQueries({ queryKey: fileQueries.list(place).queryKey });
      } catch (error) {
        dispatch({ type: 'refused', key: waiting.key, refusal: refusalOf(error) });
      }
    },
    [client, mutateAsync, onUploaded, onVersion, place],
  );

  const enqueue = useCallback(
    (waiting: Upload) => {
      line.current = line.current.then(() => send(waiting));
    },
    [send],
  );

  const pick = useCallback<FileUploads['pick']>(
    (files, { asDocument = false } = {}) => {
      const picked = files.map((file) => newUpload(file, asDocument));
      dispatch({ type: 'picked', uploads: picked });
      picked.forEach(enqueue);
    },
    [enqueue],
  );

  const retry = useCallback(
    (key: string) => {
      const refused = uploads.find((candidate) => candidate.key === key);
      if (!refused) return;
      dispatch({ type: 'retried', key });
      enqueue(refused);
    },
    [enqueue, uploads],
  );

  const dismiss = useCallback((key: string) => dispatch({ type: 'dismissed', key }), []);

  return {
    uploads,
    pick,
    retry,
    dismiss,
    isUploading: uploads.some((candidate) => candidate.state !== 'refused'),
  };
}

/** The files of a place that has a list, and deleting one of them. */
export function useFileList(place: FilePlace, { onVersion }: FileChangeOptions = {}) {
  const client = useQueryClient();
  const list = useQuery(fileQueries.list(place));
  const listKey = fileQueries.list(place).queryKey;

  const removal = useMutation({
    mutationFn: (file: StoredFile) => deleteFile(api, place, file.id as string),
    onSuccess: (written) => {
      if (written.etag) onVersion?.(written.etag);
    },
    onError: (error) => {
      if (isRoutedProblem(error)) return;
      // Somebody else deleted it first: the list below is read again and no longer shows it.
      if (isApiProblem(error) && error.is('blob-not-found')) return;
      toast.error(isApiProblem(error) ? error.detail : 'The file could not be deleted.');
    },
    onSettled: () => client.invalidateQueries({ queryKey: listKey }),
  });

  return {
    files: list.data,
    isLoading: list.isPending,
    problem: list.error,
    reload: list.refetch,
    remove: removal.mutate,
    /** The id of the file whose delete is on its way. */
    removingId: removal.isPending ? (removal.variables?.id ?? null) : null,
  };
}
