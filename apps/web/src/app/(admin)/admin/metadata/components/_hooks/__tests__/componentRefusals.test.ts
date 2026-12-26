import { ApiProblem, type Component } from '@oxneer/api';

import { namingWhatIsTaken } from '../componentRefusals';

const conflict = () =>
  new ApiProblem({
    status: 409,
    code: 'conflict',
    title: 'Conflict',
    detail: 'The request conflicts with existing data',
  });

const component = (id: string, name: string): Component => ({
  id,
  name,
  description: null,
  tags: [],
  properties: [],
});

/** The components the backend finds for a name. */
const finding =
  (...found: Component[]) =>
  () =>
    Promise.resolve(found);

test('a name another component has, whatever the case, is named at the name', async () => {
  const told = await namingWhatIsTaken(
    conflict(),
    { name: 'dimensions', description: 'Length and width' },
    finding(component('c1', 'Dimensions')),
  );

  expect(told).toMatchObject({
    code: 'conflict',
    violations: [{ field: 'name', message: 'Another component has this name' }],
  });
});

test('with the name free, it is the description another component has', async () => {
  const told = await namingWhatIsTaken(
    conflict(),
    { name: 'Dimensions', description: 'Length and width' },
    finding(component('c2', 'Dimensions of a box')),
  );

  expect(told).toMatchObject({
    violations: [
      {
        field: 'description',
        message: 'Another component has this description: word it differently',
      },
    ],
  });
});

test('a component is not its own duplicate', async () => {
  const told = await namingWhatIsTaken(
    conflict(),
    { name: 'Dimensions', description: 'Length and width' },
    finding(component('c1', 'Dimensions')),
    'c1',
  );

  expect(told).toMatchObject({ violations: [{ field: 'description' }] });
});

test('a change of the description alone asks nothing', async () => {
  const find = jest.fn(finding());

  const told = await namingWhatIsTaken(conflict(), { description: 'Length and width' }, find);

  expect(find).not.toHaveBeenCalled();
  expect(told).toMatchObject({ violations: [{ field: 'description' }] });
});

test('what cannot be told apart is told as it came', async () => {
  const refusal = conflict();
  const failing = () => Promise.reject(new Error('no connection'));

  expect(await namingWhatIsTaken(refusal, { name: 'Dimensions' }, finding())).toBe(refusal);
  expect(await namingWhatIsTaken(refusal, { name: 'Dimensions', description: 'x' }, failing)).toBe(
    refusal,
  );
});

test('another refusal is left as it is', async () => {
  const changed = new ApiProblem({
    status: 409,
    code: 'resource-changed',
    title: 'Conflict',
    detail: 'Changed',
  });
  const find = jest.fn(finding());

  expect(await namingWhatIsTaken(changed, { name: 'Dimensions' }, find)).toBe(changed);
  expect(find).not.toHaveBeenCalled();
});
