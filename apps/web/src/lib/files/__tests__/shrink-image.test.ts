import {
  CANCELLED_CHEQUE_MAX_BYTES,
  PictureNotShrinkableError,
  PROFILE_PICTURE_MAX_BYTES,
  readAsDataUrl,
  shrinkAttempts,
  shrinkImage,
} from '../shrink-image';

describe('the limits', () => {
  test('are the backend’s: 100 KB for a profile picture, 300 KB for a cheque', () => {
    expect(PROFILE_PICTURE_MAX_BYTES).toBe(102_400);
    expect(CANCELLED_CHEQUE_MAX_BYTES).toBe(307_200);
  });
});

describe('shrinkAttempts', () => {
  test('a phone’s photo starts at 1600 on its longer side, in its own proportions', () => {
    const [first] = shrinkAttempts(4000, 3000);

    expect(first).toEqual({ width: 1600, height: 1200, quality: 0.85 });
  });

  test('a small picture is never drawn larger than it is', () => {
    const [first] = shrinkAttempts(400, 300);

    expect(first).toEqual({ width: 400, height: 300, quality: 0.85 });
  });

  test('the quality goes down before the size does', () => {
    const attempts = shrinkAttempts(1600, 800).slice(0, 4);

    expect(attempts.map((attempt) => `${attempt.width}@${attempt.quality}`)).toEqual([
      '1600@0.85',
      '1600@0.7',
      '1600@0.55',
      '1200@0.85',
    ]);
  });

  test('every attempt is no better-looking than the one before', () => {
    const attempts = shrinkAttempts(3000, 4000);

    for (let at = 1; at < attempts.length; at += 1) {
      const before = attempts[at - 1]!;
      const now = attempts[at]!;
      expect(now.height < before.height || now.quality < before.quality).toBe(true);
    }
  });

  test('it stops before the picture is too small to be worth showing', () => {
    const attempts = shrinkAttempts(4000, 3000);
    const smallest = attempts[attempts.length - 1]!;

    expect(Math.max(smallest.width, smallest.height)).toBeGreaterThanOrEqual(96);
    expect(attempts.length).toBeLessThan(40);
  });

  test('a picture smaller than that gets its three qualities at its own size', () => {
    expect(shrinkAttempts(96, 40)).toHaveLength(3);
    expect(shrinkAttempts(40, 40)).toEqual([]);
  });
});

/** A stand-in canvas: a JPEG of w × h at quality q weighs w × h × q / 10 bytes. */
function fakeCanvas() {
  const written: string[] = [];
  const drawn: string[] = [];
  const closed = jest.fn();
  const decode = jest.fn(async () => ({ width: 4000, height: 3000, close: closed }));
  Object.assign(globalThis, { createImageBitmap: decode });

  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const size = () => `${this.width}x${this.height}`;
    return {
      fillStyle: '',
      fillRect: () => drawn.push(`fill ${size()}`),
      drawImage: () => drawn.push(`draw ${size()}`),
    } as unknown as CanvasRenderingContext2D;
  } as never);
  jest.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
    type,
    quality,
  ) {
    written.push(`${this.width}x${this.height}@${quality}`);
    const bytes = Math.round((this.width * this.height * (quality as number)) / 10);
    done(new Blob([new Uint8Array(bytes)], { type }));
  });
  return { written, drawn, closed, decode };
}

describe('shrinkImage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const photo = (bytes: number, type = 'image/jpeg', name = 'IMG_2041.jpeg') =>
    new File([new Uint8Array(bytes)], name, { type });

  test('a picture that already fits is sent as it is', async () => {
    const canvas = fakeCanvas();
    const small = photo(80_000);

    expect(await shrinkImage(small, PROFILE_PICTURE_MAX_BYTES)).toBe(small);
    expect(canvas.decode).not.toHaveBeenCalled();
  });

  test('a photo over the limit comes back as a JPEG that fits', async () => {
    const canvas = fakeCanvas();

    const shrunk = await shrinkImage(photo(3_000_000), PROFILE_PICTURE_MAX_BYTES);

    expect(shrunk.size).toBeLessThanOrEqual(PROFILE_PICTURE_MAX_BYTES);
    expect(shrunk.type).toBe('image/jpeg');
    expect(shrunk.name).toBe('IMG_2041.jpg');
    expect(canvas.closed).toHaveBeenCalledTimes(1);
  });

  test('it takes the first attempt that fits, not a smaller one', async () => {
    const canvas = fakeCanvas();

    await shrinkImage(photo(3_000_000), PROFILE_PICTURE_MAX_BYTES);

    // 1600×1200 weighs 163, 134 and 105 KB at the three qualities; 1200×900 at 0.85 weighs 92 KB.
    expect(canvas.written).toEqual([
      '1600x1200@0.85',
      '1600x1200@0.7',
      '1600x1200@0.55',
      '1200x900@0.85',
    ]);
  });

  test('a cheque may stay larger than a profile picture', async () => {
    const canvas = fakeCanvas();

    const shrunk = await shrinkImage(photo(3_000_000), CANCELLED_CHEQUE_MAX_BYTES);

    expect(canvas.written).toEqual(['1600x1200@0.85']);
    expect(shrunk.size).toBeGreaterThan(PROFILE_PICTURE_MAX_BYTES);
  });

  test('what was see-through is painted white before the picture is drawn', async () => {
    const canvas = fakeCanvas();

    await shrinkImage(photo(3_000_000, 'image/png', 'logo.png'), CANCELLED_CHEQUE_MAX_BYTES);

    expect(canvas.drawn).toEqual(['fill 1600x1200', 'draw 1600x1200']);
  });

  test('a small picture of a type the backend does not take is written again as a JPEG', async () => {
    fakeCanvas();

    const shrunk = await shrinkImage(
      photo(20_000, 'image/heic', 'IMG_1.heic'),
      PROFILE_PICTURE_MAX_BYTES * 100,
    );

    expect(shrunk.type).toBe('image/jpeg');
    expect(shrunk.name).toBe('IMG_1.jpg');
  });

  test('a file that is no picture is refused in words', async () => {
    const canvas = fakeCanvas();
    canvas.decode.mockRejectedValue(new DOMException('The source image could not be decoded.'));

    const call = shrinkImage(
      photo(500_000, 'application/pdf', 'scan.pdf'),
      PROFILE_PICTURE_MAX_BYTES,
    );

    await expect(call).rejects.toThrow(PictureNotShrinkableError);
    await expect(call).rejects.toThrow('This file is not a picture that can be read.');
  });

  test('a picture that fits at no attempt is refused, and its memory is given back', async () => {
    const canvas = fakeCanvas();

    const call = shrinkImage(photo(3_000_000), 50);

    await expect(call).rejects.toThrow(
      'This picture could not be made small enough. Choose another one.',
    );
    expect(canvas.closed).toHaveBeenCalledTimes(1);
  });
});

describe('readAsDataUrl', () => {
  test('gives the file as the data URL a request carries', async () => {
    const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });

    expect(await readAsDataUrl(file)).toBe('data:text/plain;base64,aGVsbG8=');
  });
});
