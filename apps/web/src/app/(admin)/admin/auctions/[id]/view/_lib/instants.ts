/** An instant of the backend as milliseconds, or null where there is none. */
export function millisOf(instant: string | null | undefined): number | null {
  return instant ? Date.parse(instant) : null;
}
