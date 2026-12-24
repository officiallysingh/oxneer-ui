import { dataOf, versioned, written } from '../versioned';

function answer(headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 200, headers });
}

describe('versioned', () => {
  test('pairs the record with the ETag as it came, quotes included', () => {
    const read = versioned({ data: { id: 'u1' }, response: answer({ ETag: '"7"' }) });

    expect(read).toEqual({ data: { id: 'u1' }, etag: '"7"' });
  });

  test('refuses a read without an ETag: a form could not save it', () => {
    expect(() => versioned({ data: { id: 'u1' }, response: answer() })).toThrow('no ETag');
  });
});

describe('written', () => {
  test('gives the new id and the next version', () => {
    const result = written({
      data: { successes: ['Record created successfully'], id: 'u1' },
      response: answer({ ETag: '"1"' }),
    });

    expect(result).toEqual({ id: 'u1', etag: '"1"' });
  });

  test('has no id for a change and a null version when the call answers none', () => {
    const result = written({
      data: { successes: ['Record updated successfully'] },
      response: answer(),
    });

    expect(result).toEqual({ id: undefined, etag: null });
  });
});

describe('dataOf', () => {
  test('gives the body', () => {
    expect(dataOf({ data: [1, 2], response: answer() })).toEqual([1, 2]);
  });

  test('refuses an answer without a body', () => {
    expect(() => dataOf({ response: answer() })).toThrow('no body');
  });
});
