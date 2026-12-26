import { ApiProblem } from '@oxneer/api';

import { namingWhatIsTaken, searchWordsOf, type FoundTemplate } from '../templateRefusals';

const conflict = () =>
  new ApiProblem({
    status: 409,
    code: 'conflict',
    title: 'Conflict',
    detail: 'The request conflicts with existing data',
  });

const template = (id: string, name: string, description: string | null = null): FoundTemplate => ({
  id,
  name,
  description,
});

/** The templates the backend finds, whatever the words. */
const finding =
  (...found: FoundTemplate[]) =>
  () =>
    Promise.resolve(found);

test('a name another template has, whatever the case, is named at the name', async () => {
  const told = await namingWhatIsTaken(
    conflict(),
    { name: 'dimensions', description: 'Length and width' },
    finding(template('c1', 'Dimensions')),
    'component',
  );

  expect(told).toMatchObject({
    code: 'conflict',
    violations: [{ field: 'name', message: 'Another component has this name' }],
  });
});

test('with the name free, a description another template has is named at the description', async () => {
  const told = await namingWhatIsTaken(
    conflict(),
    { name: 'Dimensions', description: 'Length and width' },
    finding(template('c2', 'Dimensions of a box', 'Length and width')),
    'catalogue or form',
  );

  expect(told).toMatchObject({
    violations: [
      {
        field: 'description',
        message: 'Another catalogue or form has this description: word it differently',
      },
    ],
  });
});

test('a template is not its own duplicate', async () => {
  const refusal = conflict();

  const told = await namingWhatIsTaken(
    refusal,
    { name: 'Dimensions', description: 'Length and width' },
    finding(template('c1', 'Dimensions', 'Length and width')),
    'component',
    'c1',
  );

  expect(told).toBe(refusal);
});

test('what no list shows, as the name of a deleted catalogue, is told as it came', async () => {
  const refusal = conflict();

  const told = await namingWhatIsTaken(
    refusal,
    { name: 'Mobile phones', description: 'What is said of a phone' },
    finding(template('c9', 'Mobile phones of old', 'Another description')),
    'catalogue or form',
  );

  expect(told).toBe(refusal);
});

test('a refusal is told as it came when the templates cannot be read', async () => {
  const refusal = conflict();
  const failing = () => Promise.reject(new Error('no connection'));

  expect(await namingWhatIsTaken(refusal, { name: 'Dimensions' }, failing, 'component')).toBe(
    refusal,
  );
});

test('another refusal is left as it is, and nothing is asked', async () => {
  const changed = new ApiProblem({
    status: 409,
    code: 'resource-changed',
    title: 'Conflict',
    detail: 'Changed',
  });
  const find = jest.fn(finding());

  expect(await namingWhatIsTaken(changed, { name: 'Dimensions' }, find, 'component')).toBe(changed);
  expect(find).not.toHaveBeenCalled();
});

test('a text is looked up by its five longest words, each once: the backend takes no more phrases', () => {
  expect(searchWordsOf('Length, width and height of a packed item')).toBe(
    'Length width height packed item',
  );
  expect(searchWordsOf('the box, the lid and the box again')).toBe('the box lid and again');
  expect(searchWordsOf('one two three four five six seven').split(' ')).toHaveLength(5);
});

test('short words and words of any script are looked up too', () => {
  expect(searchWordsOf('TV 4K')).toBe('TV 4K');
  expect(searchWordsOf('मोबाइल फ़ोन')).toBe('मोबाइल फ़ोन');
  expect(searchWordsOf(' – , ')).toBe('');
});
