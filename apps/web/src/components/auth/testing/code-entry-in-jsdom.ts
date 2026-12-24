/**
 * For tests that render `CodeEntry`. Its input (the `input-otp` library) asks the browser what
 * lies under a point and watches its own size; jsdom has neither.
 */
export function prepareJsdomForCodeEntry(): void {
  document.elementFromPoint ??= () => null;
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
