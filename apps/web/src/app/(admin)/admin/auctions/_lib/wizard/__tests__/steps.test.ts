import { requestedStep, setupPath } from '../steps';

describe('requestedStep', () => {
  it.each([
    ['1', 1],
    ['3', 3],
    ['6', 6],
  ])('?step=%s opens step %i: a link names the wizard’s own six numbers', (raw, step) => {
    expect(requestedStep(raw)).toBe(step);
  });

  // 7 was the wizard's invitations, which are the view's now.
  it.each([null, '', '0', '7', '8', '2.5', 'schedule'])('%p opens the first step', (raw) => {
    expect(requestedStep(raw)).toBe(1);
  });
});

describe('setupPath', () => {
  it('is the setup of the auction, at a step when one is named', () => {
    expect(setupPath('a1')).toBe('/admin/auctions/a1/edit');
    expect(setupPath('a1', 3)).toBe('/admin/auctions/a1/edit?step=3');
  });
});
