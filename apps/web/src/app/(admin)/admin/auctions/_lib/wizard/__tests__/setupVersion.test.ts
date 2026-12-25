import { followsDirectly } from '../setupVersion';

describe('whether a version is the next one after the version held', () => {
  test('the backend counts the setup’s versions: the next is one more', () => {
    expect(followsDirectly('"1"', '"2"')).toBe(true);
    expect(followsDirectly('"9"', '"10"')).toBe(true);
  });

  test('two more: something else was saved in between', () => {
    expect(followsDirectly('"1"', '"3"')).toBe(false);
  });

  test('the same or an older one is not the next', () => {
    expect(followsDirectly('"2"', '"2"')).toBe(false);
    expect(followsDirectly('"3"', '"2"')).toBe(false);
  });

  test('a weak tag counts as its number', () => {
    expect(followsDirectly('W/"4"', 'W/"5"')).toBe(true);
  });

  test('a tag that is no count cannot be told: it is taken, as the integration guide says', () => {
    expect(followsDirectly('"1"', '"0f3a9c"')).toBe(true);
    expect(followsDirectly('"abc"', '"2"')).toBe(true);
  });
});
