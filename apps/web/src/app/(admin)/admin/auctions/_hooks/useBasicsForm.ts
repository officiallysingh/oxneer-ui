'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createAuction, isApiProblem, updateAuction, type AuctionCreation } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { parseApiError } from '@/lib/api-errors';
import { tellProblem } from '@/lib/forms/show-problem';
import { isRoutedProblem } from '@/lib/problem-routing';
import { ROUTES } from '@/lib/routes';

import {
  auctionCreationOf,
  basicsChangeSince,
  basicsRefusalOnFields,
  isAuctioneerRefusal,
  isSubCategoryRefusal,
} from '../_lib/wizard/basics';
import { applyPreset } from '../_lib/wizard/steps';
import { keepingTyped } from '../_lib/wizard/typed';
import type { BasicsState } from '../_lib/wizard/types';
import { validateBasics } from '../_lib/wizard/validation';
import { saveReservePrice } from './reserveSave';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';
import { AUCTIONEER_CANDIDATES_KEY } from './useAuctioneerCandidates';
import { SUB_CATEGORY_CHOICES_KEY } from './useSubCategoryChoices';

/** The screen that follows Basics: where the setup of a new auction goes on. */
const NEXT_SCREEN = 2;
const COULD_NOT_SAVE = 'Could not save Basics and unit.';

export interface BasicsFormOptions {
  /** What the form opens with: the saved auction's values, or those a new auction starts from. */
  initial: BasicsState;
  /** Null for a new auction: the first save of this screen creates it. */
  setup: AuctionSetup | null;
  /** The saved unit's type, where it is one this screen cannot edit. */
  unit?: { rawType: string; supported: boolean };
}

const sameValues = (one: BasicsState, other: BasicsState) =>
  JSON.stringify(one) === JSON.stringify(other);

/**
 * The Basics screen's form. Its first save creates the auction, whose setup then goes on at its
 * own page; every later save sends what differs from what the backend holds, with the wizard's
 * version, and the reserve price as the write of its own that it is.
 */
export function useBasicsForm({ initial, setup, unit }: BasicsFormOptions) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [basics, setBasics] = useState(initial);
  // What the backend holds of the screen; of a new auction, what the form opened with.
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // The auction was read again under this form (a reload that keeps what was typed): what the
  // person changed stays, and everything else is what was read.
  const [filledWith, setFilledWith] = useState(initial);
  if (filledWith !== initial) {
    setFilledWith(initial);
    setBasics(keepingTyped(basics, saved, initial));
    setSaved(initial);
  }

  // The reserve price is a write of its own, after the auction's: until it is through, the
  // screen is not saved, whatever the two sets of values say.
  const [reserveIsOwed, setReserveIsOwed] = useState(false);
  // Created, and on the way to its own page: nothing is created a second time meanwhile.
  const isCreated = useRef(false);
  // A mutation, so that a refusal the app answers everywhere (no access, the session ended) reaches it.
  const { mutateAsync: sendCreation } = useMutation({
    mutationFn: (creation: AuctionCreation) => createAuction(api, creation),
  });

  const unsaved = !sameValues(basics, saved) || reserveIsOwed;

  const patch = (value: Partial<BasicsState>) => {
    setErrors({});
    setBasics((before) => {
      const { preset, ...rest } = value;
      const changed = { ...before, ...rest };
      // A preset brings its direction with it.
      return preset !== undefined && preset !== before.preset
        ? applyPreset(changed, preset)
        : changed;
    });
  };

  /**
   * What the screen fills in by itself when it opens (the signed-in user as the first
   * auctioneer) belongs to what the form opened with: nothing the person has to save or discard.
   */
  const prefill = (value: Partial<BasicsState>) => {
    setBasics((before) => ({ ...before, ...value }));
    setSaved((before) => ({ ...before, ...value }));
  };

  /** A new auction exists from its first save: its setup goes on where its version is read. */
  const create = async () => {
    const creation = auctionCreationOf(basics);
    if (!creation) throw new Error('Add a listing and an opening price first.');

    const { id } = await sendCreation(creation);
    if (!id) throw new Error('The auction was created, but the answer did not name it.');
    isCreated.current = true;
    setSaved(basics);
    // No toast: the wizard goes on to the next screen, and a toast lies over its
    // "Save & continue" for as long as the pointer rests there.
    router.replace(`${ROUTES.admin}/auctions/${id}/edit?step=${NEXT_SCREEN}`);
  };

  const update = async (saving: AuctionSetup) => {
    const reserveIsTouched = saved.reserveEnabled || basics.reserveEnabled;
    const change = basicsChangeSince(saved, basics);
    if (change) {
      // Owed from here on: should the reserve's write fail, the next save sends it again.
      if (reserveIsTouched) setReserveIsOwed(true);
      await saving.save((ifMatch) => updateAuction(api, saving.auctionId, change, ifMatch));
      setSaved(basics);
    }
    // After the auction's own change: the reserve is a margin on the opening price just saved.
    if (reserveIsTouched || reserveIsOwed) {
      await saveReservePrice(saving.save, saving.auctionId, basics);
      setReserveIsOwed(false);
    }
    setSaved(basics);
  };

  const report = (error: unknown) => {
    // Changed elsewhere: the wizard's dialog asks what to do with what was typed, and says it all.
    // Frozen: the screens turn read-only, and the backend's sentence says why the save failed.
    if (isAnsweredBySetup(error)) {
      const changedElsewhere = isApiProblem(error) && error.is('resource-changed');
      if (!changedElsewhere) tellProblem(error);
      return;
    }
    if (isRoutedProblem(error)) return;
    // A refusal belongs on the field it is about, in the backend's sentence.
    if (isApiProblem(error)) {
      const refusal = basicsRefusalOnFields(error);
      // Someone named can no longer be: who can is read again, so the search stops offering them.
      if (isAuctioneerRefusal(error)) {
        void queryClient.invalidateQueries({ queryKey: AUCTIONEER_CANDIDATES_KEY });
      }
      // A chosen sub-category is gone from the master data: what can be chosen is read again.
      if (isSubCategoryRefusal(error)) {
        void queryClient.invalidateQueries({ queryKey: SUB_CATEGORY_CHOICES_KEY });
      }
      setErrors({ ...refusal.errors, ...(refusal.allShown ? {} : { general: error.detail }) });
      // Said on its fields, the screen brings the first into view. What has no field is said here.
      if (!refusal.allShown) toast.error(error.detail);
      return;
    }
    const parsed = parseApiError(error);
    // The summary names every violation, e.g. "Sub categories must not be empty."
    const message = parsed.summary || COULD_NOT_SAVE;
    setErrors({ ...parsed.fieldErrors, general: message });
    toast.error(message);
  };

  /** Checks and saves the screen. Answers whether the wizard may open the next one. */
  const save = async (): Promise<boolean> => {
    // The screen says each of these at its field and puts the cursor in the first.
    const problems = validateBasics(basics, setup ? saved : undefined);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return false;
    }
    try {
      if (!setup) {
        if (!isCreated.current) await create();
        // The new auction's own page takes over, at the next screen.
        return false;
      }
      // Saved as it is: the wizard goes on without another round trip.
      if (unsaved) await update(setup);
      return true;
    } catch (error) {
      report(error);
      return false;
    }
  };

  return {
    basics,
    errors,
    patch,
    prefill,
    save,
    /** The form holds something the backend does not. */
    unsaved,
    /** The saved unit's type in words, where this screen keeps it without editing it. */
    unitNotice:
      unit && !unit.supported && unit.rawType
        ? unit.rawType.replace(/_/g, ' ').toLowerCase()
        : null,
  };
}

export type BasicsForm = ReturnType<typeof useBasicsForm>;
