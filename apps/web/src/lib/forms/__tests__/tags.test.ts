import { tagsProblem, tagsRule } from '../tags';

test('tags of letters and digits, their words one space apart, pass', () => {
  expect(tagsProblem(['phone', 'iPhone 14', '5g'], 3)).toBeNull();
});

test('more tags than the record takes are refused by their number', () => {
  expect(tagsProblem(['one', 'two', 'three', 'four'], 3)).toBe('3 tags at most');
});

test('a tag the backend would refuse is named, with the rule', () => {
  expect(tagsProblem(['ok', 'x', 'far too long tag'], 5)).toBe(
    '“x” and “far too long tag” cannot be tags: a tag takes 2 to 10 letters or digits, its words one space apart',
  );
  expect(tagsProblem(['semi-new'], 5)).toBe(
    '“semi-new” cannot be a tag: a tag takes 2 to 10 letters or digits, its words one space apart',
  );
});

test('the rule of a form says the same', () => {
  const answer = tagsRule(3).safeParse(['a  b']);

  expect(answer.success).toBe(false);
  expect(answer.error?.issues[0]?.message).toContain('“a  b” cannot be a tag');
});
