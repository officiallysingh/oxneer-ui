import { shownAfterDeleteOf } from '../shown-template';

const address = { id: 'c1' };
const size = { id: 'c2' };

test('the sheet of a deleted template closes', () => {
  expect(shownAfterDeleteOf(address, address)).toBeNull();
});

test('a sheet opened for another template while the delete ran stays open', () => {
  expect(shownAfterDeleteOf(address, size)).toBe(size);
  expect(shownAfterDeleteOf(address, null)).toBeNull();
});
