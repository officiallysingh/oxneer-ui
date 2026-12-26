import { scrollLeftShowing } from '../strip-scroll';

// A strip that shows 300 px, from 20 to 320 on the screen.
const STRIP = { left: 20, right: 320 };

describe('where a strip stands to show one of its items', () => {
  it('stays where it is when the item shows whole', () => {
    expect(scrollLeftShowing(0, STRIP, { left: 20, right: 120 })).toBe(0);
    expect(scrollLeftShowing(140, STRIP, { left: 200, right: 320 })).toBe(140);
  });

  it('moves on by what of the item is cut off at the end', () => {
    expect(scrollLeftShowing(0, STRIP, { left: 300, right: 410 })).toBe(90);
    expect(scrollLeftShowing(50, STRIP, { left: 500, right: 580 })).toBe(310);
  });

  it('moves back by what of the item is cut off at the start', () => {
    expect(scrollLeftShowing(200, STRIP, { left: -60, right: 40 })).toBe(120);
  });
});
