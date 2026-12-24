import {
  deleteFile,
  filesOfAuction,
  listFiles,
  problemOfAnswer,
  uploadFile,
  type StoredFile,
  type Written,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient } from '@/lib/query-client';

import { useFileList, useFileUploads } from '../useFiles';

// The calls themselves are tested in packages/api, against recorded answers and the backend.
jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  uploadFile: jest.fn(),
  deleteFile: jest.fn(),
  listFiles: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const sendUpload = jest.mocked(uploadFile);
const sendDelete = jest.mocked(deleteFile);
const readList = jest.mocked(listFiles);

const place = filesOfAuction('6b2cfa7872f8aec7728fedfe');
const recordedFiles = recordedAnswer('197-files-list.json').body as StoredFile[];
const picture = new File(['p'], 'front.png', { type: 'image/png' });
const brochure = new File(['b'], 'brochure.pdf', { type: 'application/pdf' });

function recordedProblem(file: string) {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

/** An answer the test gives when it chooses to. */
function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let client: QueryClient;
let routes: jest.Mocked<ProblemRoutes>;

beforeEach(() => {
  jest.clearAllMocks();
  routes = {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
  client = createQueryClient(() => routes);
  jest.spyOn(toast, 'error').mockImplementation(() => '');
  readList.mockResolvedValue(recordedFiles);
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

describe('useFileUploads', () => {
  const statesOf = (uploads: { file: File; state: string }[]) =>
    uploads.map((upload) => `${upload.file.name}:${upload.state}`);

  test('sends the picked files one after another, never two at once', async () => {
    const first = pending<Written>();
    const second = pending<Written>();
    sendUpload.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useFileUploads(place), { wrapper });

    act(() => result.current.pick([picture, brochure]));

    await waitFor(() =>
      expect(statesOf(result.current.uploads)).toEqual([
        'front.png:uploading',
        'brochure.pdf:waiting',
      ]),
    );
    expect(sendUpload).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve({ id: 'f1', etag: '"2"' }));

    await waitFor(() =>
      expect(statesOf(result.current.uploads)).toEqual(['brochure.pdf:uploading']),
    );
    expect(sendUpload).toHaveBeenCalledTimes(2);
    expect(sendUpload).toHaveBeenLastCalledWith({}, place, brochure, { asDocument: false });

    await act(async () => second.resolve({ id: 'f2', etag: '"3"' }));

    await waitFor(() => expect(result.current.uploads).toEqual([]));
    expect(result.current.isUploading).toBe(false);
  });

  test('files picked while one is on its way wait behind it', async () => {
    const first = pending<Written>();
    sendUpload.mockReturnValueOnce(first.promise).mockResolvedValue({ id: 'f2', etag: '"3"' });
    const { result } = renderHook(() => useFileUploads(place), { wrapper });

    act(() => result.current.pick([picture]));
    await waitFor(() => expect(sendUpload).toHaveBeenCalledTimes(1));
    act(() => result.current.pick([brochure]));

    expect(sendUpload).toHaveBeenCalledTimes(1);
    expect(result.current.isUploading).toBe(true);

    await act(async () => first.resolve({ id: 'f1', etag: '"2"' }));

    await waitFor(() => expect(sendUpload).toHaveBeenCalledTimes(2));
  });

  test('tells the screen the auction’s next version after each stored file', async () => {
    sendUpload
      .mockResolvedValueOnce({ id: 'f1', etag: '"2"' })
      .mockResolvedValueOnce({ id: 'f2', etag: '"3"' });
    const onVersion = jest.fn();
    const onUploaded = jest.fn();
    const { result } = renderHook(() => useFileUploads(place, { onVersion, onUploaded }), {
      wrapper,
    });

    act(() => result.current.pick([picture, brochure]));

    await waitFor(() => expect(result.current.uploads).toEqual([]));
    expect(onVersion.mock.calls).toEqual([['"2"'], ['"3"']]);
    expect(onUploaded).toHaveBeenLastCalledWith({ id: 'f2', etag: '"3"' });
  });

  test('a place without a version (a listing) gives none', async () => {
    sendUpload.mockResolvedValueOnce({ id: 'f1', etag: null });
    const onVersion = jest.fn();
    const { result } = renderHook(() => useFileUploads(place, { onVersion }), { wrapper });

    act(() => result.current.pick([picture]));

    await waitFor(() => expect(result.current.uploads).toEqual([]));
    expect(onVersion).not.toHaveBeenCalled();
  });

  test('reads the place’s list again after a stored file', async () => {
    sendUpload.mockResolvedValueOnce({ id: 'f1', etag: '"2"' });
    const { result } = renderHook(
      () => ({ uploads: useFileUploads(place), list: useFileList(place) }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.list.files).toHaveLength(5));
    expect(readList).toHaveBeenCalledTimes(1);

    act(() => result.current.uploads.pick([picture]));

    await waitFor(() => expect(readList).toHaveBeenCalledTimes(2));
  });

  test('passes on that a picture is kept as a document', async () => {
    sendUpload.mockResolvedValueOnce({ id: 'f1', etag: '"2"' });
    const { result } = renderHook(() => useFileUploads(place), { wrapper });

    act(() => result.current.pick([picture], { asDocument: true }));

    await waitFor(() => expect(result.current.uploads).toEqual([]));
    expect(sendUpload).toHaveBeenCalledWith({}, place, picture, { asDocument: true });
  });

  test('a file over the limit stays with the backend’s sentence, and the next one still goes', async () => {
    sendUpload
      .mockRejectedValueOnce(recordedProblem('200-file-too-large.json'))
      .mockResolvedValueOnce({ id: 'f2', etag: '"2"' });
    const { result } = renderHook(() => useFileUploads(place), { wrapper });

    act(() => result.current.pick([picture, brochure]));

    await waitFor(() => expect(statesOf(result.current.uploads)).toEqual(['front.png:refused']));
    expect(result.current.uploads[0]?.refusal).toEqual({
      message: 'Uploaded file size 1471213B exceeds maximum allowed size 1048576B',
      hint: null,
      canRetry: false,
    });
    expect(sendUpload).toHaveBeenCalledTimes(2);
    expect(result.current.isUploading).toBe(false);
  });

  test('bad timing is told at the file, not by the app’s general notice, and can be tried again', async () => {
    const badTiming = problemOfAnswer(409, {
      status: 409,
      code: 'concurrency-failure-exception',
      title: 'Conflict',
      detail: 'Row was updated or deleted by another transaction',
    });
    sendUpload.mockRejectedValueOnce(badTiming).mockResolvedValueOnce({ id: 'f1', etag: '"4"' });
    const { result } = renderHook(() => useFileUploads(place), { wrapper });

    act(() => result.current.pick([picture]));
    await waitFor(() => expect(statesOf(result.current.uploads)).toEqual(['front.png:refused']));

    expect(routes.changedAtTheSameMoment).not.toHaveBeenCalled();
    expect(result.current.uploads[0]?.refusal?.canRetry).toBe(true);
    // It never tries again by itself.
    expect(sendUpload).toHaveBeenCalledTimes(1);

    act(() => result.current.retry(result.current.uploads[0]!.key));

    await waitFor(() => expect(result.current.uploads).toEqual([]));
    expect(sendUpload).toHaveBeenCalledTimes(2);
    expect(sendUpload).toHaveBeenLastCalledWith({}, place, picture, { asDocument: false });
  });

  test('a refused file leaves the line when it is dismissed', async () => {
    sendUpload.mockRejectedValueOnce(recordedProblem('201-file-type-not-allowed.json'));
    const { result } = renderHook(() => useFileUploads(place), { wrapper });
    act(() => result.current.pick([picture]));
    await waitFor(() => expect(statesOf(result.current.uploads)).toEqual(['front.png:refused']));

    act(() => result.current.dismiss(result.current.uploads[0]!.key));

    expect(result.current.uploads).toEqual([]);
  });
});

describe('useFileList', () => {
  test('reads the files of the place', async () => {
    const { result } = renderHook(() => useFileList(place), { wrapper });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.files).toEqual(recordedFiles));
    expect(readList).toHaveBeenCalledWith({}, place);
  });

  test('keeps the lists of two places apart', async () => {
    const other = filesOfAuction('another');
    readList.mockImplementation(async (_api, asked) => (asked === other ? [] : recordedFiles));

    const { result } = renderHook(() => ({ one: useFileList(place), two: useFileList(other) }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.two.files).toEqual([]));
    expect(result.current.one.files).toHaveLength(5);
  });

  test('gives the problem of a failed read', async () => {
    const notFound = recordedProblem('203-file-not-found.json');
    readList.mockRejectedValue(notFound);

    const { result } = renderHook(() => useFileList(place), { wrapper });

    await waitFor(() => expect(result.current.problem).toBe(notFound));
  });

  test('a delete names the file on its way, tells the next version and reads the list again', async () => {
    const answer = pending<Written>();
    sendDelete.mockReturnValueOnce(answer.promise);
    const onVersion = jest.fn();
    const { result } = renderHook(() => useFileList(place, { onVersion }), { wrapper });
    await waitFor(() => expect(result.current.files).toHaveLength(5));
    const brochureFile = recordedFiles[4]!;

    act(() => result.current.remove(brochureFile));

    await waitFor(() => expect(result.current.removingId).toBe(brochureFile.id));
    expect(sendDelete).toHaveBeenCalledWith({}, place, brochureFile.id);

    await act(async () => answer.resolve({ etag: '"5"' }));

    await waitFor(() => expect(result.current.removingId).toBeNull());
    expect(onVersion).toHaveBeenCalledWith('"5"');
    expect(readList).toHaveBeenCalledTimes(2);
  });

  test('a file somebody else deleted first is no error: the list is read again', async () => {
    sendDelete.mockRejectedValueOnce(recordedProblem('203-file-not-found.json'));
    const { result } = renderHook(() => useFileList(place), { wrapper });
    await waitFor(() => expect(result.current.files).toHaveLength(5));

    act(() => result.current.remove(recordedFiles[4]!));

    await waitFor(() => expect(readList).toHaveBeenCalledTimes(2));
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('a refused delete shows the backend’s sentence', async () => {
    const frozen = problemOfAnswer(409, {
      status: 409,
      code: 'auction-setup-frozen',
      title: 'Conflict',
      detail: 'The auction is published: its setup can no longer be changed',
    });
    sendDelete.mockRejectedValueOnce(frozen);
    const { result } = renderHook(() => useFileList(place), { wrapper });
    await waitFor(() => expect(result.current.files).toHaveLength(5));

    act(() => result.current.remove(recordedFiles[4]!));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'The auction is published: its setup can no longer be changed',
      ),
    );
  });
});
