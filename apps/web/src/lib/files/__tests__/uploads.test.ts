import { ApiProblem, problemOfAnswer, problemOfNoAnswer } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { ACCEPTED_FILES, newUpload, refusalOf, uploadsReducer, type Upload } from '../uploads';

function recordedProblem(file: string): ApiProblem {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

const fileNamed = (name: string) => new File(['x'], name);

describe('newUpload', () => {
  test('waits, with a key of its own even for two files of one name', () => {
    const first = newUpload(fileNamed('a.png'), false);
    const second = newUpload(fileNamed('a.png'), true);

    expect(first).toMatchObject({ state: 'waiting', refusal: null, asDocument: false });
    expect(second.asDocument).toBe(true);
    expect(second.key).not.toBe(first.key);
  });
});

describe('uploadsReducer', () => {
  let a: Upload;
  let b: Upload;
  beforeEach(() => {
    a = newUpload(fileNamed('a.png'), false);
    b = newUpload(fileNamed('b.pdf'), false);
  });
  const statesOf = (uploads: Upload[]) =>
    uploads.map((upload) => `${upload.file.name}:${upload.state}`);

  test('picked files join the end of the line', () => {
    const line = uploadsReducer([a], { type: 'picked', uploads: [b] });

    expect(statesOf(line)).toEqual(['a.png:waiting', 'b.pdf:waiting']);
  });

  test('the one that started is uploading, the other still waits', () => {
    const line = uploadsReducer([a, b], { type: 'started', key: a.key });

    expect(statesOf(line)).toEqual(['a.png:uploading', 'b.pdf:waiting']);
  });

  test('a stored file leaves the line', () => {
    const line = uploadsReducer([a, b], { type: 'stored', key: a.key });

    expect(statesOf(line)).toEqual(['b.pdf:waiting']);
  });

  test('a refused file stays, with the reason', () => {
    const refusal = { message: 'Too large', hint: null, canRetry: false };

    const line = uploadsReducer([a, b], { type: 'refused', key: a.key, refusal });

    expect(statesOf(line)).toEqual(['a.png:refused', 'b.pdf:waiting']);
    expect(line[0]?.refusal).toBe(refusal);
  });

  test('a retried file waits again, without its old reason', () => {
    const refusal = { message: 'Bad timing', hint: null, canRetry: true };
    const refused = uploadsReducer([a], { type: 'refused', key: a.key, refusal });

    const line = uploadsReducer(refused, { type: 'retried', key: a.key });

    expect(line[0]).toMatchObject({ state: 'waiting', refusal: null });
  });

  test('a dismissed file leaves the line', () => {
    expect(uploadsReducer([a, b], { type: 'dismissed', key: b.key })).toEqual([a]);
  });

  test('the line it was given is left as it was', () => {
    const before = [a, b];

    uploadsReducer(before, { type: 'started', key: a.key });

    expect(statesOf(before)).toEqual(['a.png:waiting', 'b.pdf:waiting']);
  });
});

describe('refusalOf', () => {
  test('a file over the limit: the backend’s sentence, and no second try', () => {
    expect(refusalOf(recordedProblem('200-file-too-large.json'))).toEqual({
      message: 'Uploaded file size 1471213B exceeds maximum allowed size 1048576B',
      hint: null,
      canRetry: false,
    });
  });

  test('a file of no accepted type: the backend’s sentence and what is accepted', () => {
    expect(refusalOf(recordedProblem('201-file-type-not-allowed.json'))).toEqual({
      message: 'Invalid Media Type application/x-msdownload',
      hint: ACCEPTED_FILES,
      canRetry: false,
    });
  });

  test.each(['concurrency-failure-exception', 'optimistic-locking-failure-exception'])(
    'bad timing (%s): nothing was stored, and the same file can go again',
    (code) => {
      const problem = new ApiProblem({
        status: 409,
        code,
        title: 'Conflict',
        detail: 'Row was updated',
      });

      expect(refusalOf(problem)).toEqual({
        message: 'Something else was saved at the same moment, so this file was not stored.',
        hint: null,
        canRetry: true,
      });
    },
  );

  test('no answer: the server could not be reached, try again', () => {
    expect(refusalOf(problemOfNoAnswer())).toMatchObject({
      message: 'The server could not be reached.',
      canRetry: true,
    });
  });

  test('any other refusal: the backend’s sentence as it comes', () => {
    const problem = new ApiProblem({
      status: 409,
      code: 'auction-files-limit-reached',
      title: 'Conflict',
      detail: 'An auction can have at most 50 files',
    });

    expect(refusalOf(problem)).toEqual({
      message: 'An auction can have at most 50 files',
      hint: null,
      canRetry: false,
    });
  });

  test('a fault of the page itself shows no technical text', () => {
    expect(refusalOf(new TypeError('x is undefined'))).toEqual({
      message: 'The file could not be uploaded.',
      hint: null,
      canRetry: true,
    });
  });
});
