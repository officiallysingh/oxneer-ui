'use client';

import { useEffect, useRef, type RefObject } from 'react';

// Not from the folder's index: the screens' contexts import hooks of this folder.
import { useAuctionWizard } from '../_context/AuctionWizardContext';

/** The frame of every editor that opens in a row of a setup screen carries this. */
export const OPEN_EDITOR_SLOT = 'inline-editor';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex="0"]';

/** Shows the editor that is open and puts the keyboard into it. */
export function revealOpenEditor(): void {
  const editor = document.querySelector<HTMLElement>(`[data-slot="${OPEN_EDITOR_SLOT}"]`);
  editor?.scrollIntoView({ block: 'center' });
  editor?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
}

/**
 * For an editor that opens in a row of a setup screen and holds what is typed in it itself.
 * The wizard is told that it is open for as long as it is shown, so the screen is not left with
 * it: what was typed would be gone without a word. And when it closes with the keyboard in it,
 * the keyboard goes to the row it was opened from, not to the top of the page.
 *
 * Answers the ref for the editor's outermost element.
 */
export function useOpenEditor(): RefObject<HTMLDivElement | null> {
  const { holdEditorOpen } = useAuctionWizard();
  const editor = useRef<HTMLDivElement>(null);

  useEffect(() => holdEditorOpen(), [holdEditorOpen]);

  useEffect(() => {
    const row = editor.current?.parentElement;
    return () => {
      // Focus that was in the editor is on the page's body once the editor is gone. Focus
      // the person moved elsewhere stays where they put it.
      if (document.activeElement !== document.body) return;
      row?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    };
  }, []);

  return editor;
}
