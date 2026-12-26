/** From where to where something reaches sideways on the screen, as a rectangle of the browser says it. */
export interface Span {
  left: number;
  right: number;
}

/**
 * Where a strip that scrolls sideways must stand for one of its items to show whole: no further
 * than needed, and where it stands when the item already shows. Only the strip is moved by it:
 * `scrollIntoView` would also scroll the page until the strip itself is on the screen, past
 * whatever stands above it.
 */
export function scrollLeftShowing(scrollLeft: number, strip: Span, item: Span): number {
  if (item.left < strip.left) return scrollLeft - (strip.left - item.left);
  if (item.right > strip.right) return scrollLeft + (item.right - strip.right);
  return scrollLeft;
}
