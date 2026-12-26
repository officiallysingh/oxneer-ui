import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Reads again everything under a key, after a change or when the person asks for it. What is
 * being read at that moment is dropped first: an invalidation alone lets a list's first read run
 * on, and one begun before the change would put the rows of before it on the screen.
 */
export async function readAgain(queryClient: QueryClient, queryKey: QueryKey): Promise<void> {
  await queryClient.cancelQueries({ queryKey });
  await queryClient.invalidateQueries({ queryKey });
}
