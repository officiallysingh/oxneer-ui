/** The pages of a list the backend pages: which is the last, and whether one is behind it. */
import type { Page } from '@oxneer/api';

/** The last page that holds rows; the first one when there are none. */
export function lastPageOf(page: Page<unknown>): number {
  return Math.max(0, page.page.totalPages - 1);
}

/**
 * Whether the page asked for is behind the end of the list. The backend answers such a page
 * empty; it happens when the last rows of the last page are deleted while it is shown.
 */
export function isBeyondLastPage(page: Page<unknown>, pageIndex: number): boolean {
  return page.content.length === 0 && pageIndex > lastPageOf(page);
}
