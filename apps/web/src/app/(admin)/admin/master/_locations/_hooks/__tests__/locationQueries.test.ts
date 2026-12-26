import { QueryClient, QueryObserver } from '@tanstack/react-query';

import { locationQueries, readLocationsAgain } from '../locationQueries';

/** A read whose answer the test gives when it chooses. */
function heldBack<Answer>() {
  let answer: (value: Answer) => void = () => undefined;
  const promise = new Promise<Answer>((resolve) => {
    answer = resolve;
  });
  return { promise, answer };
}

test('a first read that was under way when something changed does not put the old rows on the screen', async () => {
  const queryClient = new QueryClient();
  const beforeTheChange = heldBack<string[]>();
  const reads = [() => beforeTheChange.promise, () => Promise.resolve(['after the change'])];
  const queryKey = [...locationQueries.all, 'areas', 'page', { phrases: ['aundh'] }];
  // A list on the screen, as a search just typed leaves it: its first read is under way.
  const list = new QueryObserver<string[]>(queryClient, {
    queryKey,
    queryFn: () => (reads.shift() ?? (() => Promise.resolve(['a later read'])))(),
  });
  const stopWatching = list.subscribe(() => undefined);

  const readAgain = readLocationsAgain(queryClient);
  // The read begun before the change answers only now, with what was there before it.
  beforeTheChange.answer(['before the change']);
  await readAgain;

  expect(queryClient.getQueryData(queryKey)).toEqual(['after the change']);
  stopWatching();
  queryClient.clear();
});
