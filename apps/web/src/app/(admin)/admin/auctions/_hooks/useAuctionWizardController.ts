'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isApiProblem, updateAuction } from '@oxneer/api';
import {
  auctionsApi,
  type AuctionSetupSummary as LegacySetupSummary,
  type AuctionVM,
  type PolicyItemRQ,
  type WorkflowStepPhase,
} from '@oxneer/api/legacy';
import { toast } from '@oxneer/ui';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';
import { isRoutedProblem } from '@/lib/problem-routing';
import { ROUTES } from '@/lib/routes';
import { parseApiError } from '@/lib/api-errors';
import { resolveStr } from '@/components/common/admin/format';
import {
  SETUP_STEPS,
  STEP_LABELS,
  applyPreset,
  blockerSummary,
  flagDependents,
  isSetupStep,
  type ReviewFlags,
  type WizardStepId,
} from '../_lib/wizard/steps';
import type {
  AwardState,
  BasicsState,
  InviteStats,
  ParticipationState,
  ScheduleState,
  WizardState,
} from '../_lib/wizard/types';
import { collectIssues, validateStep, type ReviewIssue } from '../_lib/wizard/validation';
import { collectWorkflowIssues } from '../_lib/wizard/stepDraft';
import { mapAuctionToWizardState } from '../_lib/wizard/editWizardMapping';
import {
  buildPostAuctionPolicies,
  buildPreAuctionPolicies,
  isClearingPolicy,
  isParticipationPolicy,
} from '../_lib/wizard/payload';
import { EMPTY_PENDING_STEPS, type PendingSteps } from '../_lib/wizard/pendingSteps';
import { isPostStep } from '../_lib/wizard/workflow';
import {
  basicsChangeSince,
  basicsRefusalOnFields,
  isAuctioneerRefusal,
  isSubCategoryRefusal,
} from '../_lib/wizard/basics';
import { AUCTIONEER_CANDIDATES_KEY } from './useAuctioneerCandidates';
// Not from the folder's index: it also exports the wizard's own context, which imports this hook.
import { useAuctionSetupIfCreated } from '../_context/AuctionSetupContext';
import { auctionQueries } from './auctionQueries';
import { saveReservePrice } from './reserveSave';
import { SUB_CATEGORY_CHOICES_KEY } from './useSubCategoryChoices';
import { isAnsweredBySetup } from './useAuctionSetup';
import type { WorkflowDrafts } from './useWorkflow';
import { schedulePayload, useWizardPersistence } from './useWizardPersistence';

export interface AuctionWizardConfig {
  mode: 'create' | 'edit';
  initialState: WizardState;
  /** Null for a new auction until Basics and unit is saved. */
  auctionId: string | null;
  auctionType: string;
  initialStep?: number;
  savedPolicies?: PolicyItemRQ[];
  workflowCounts?: { pre: number; post: number };
  unit?: { id?: string; rawType: string; supported: boolean };
  /** Raw ISO start time, used when the form's start is empty. */
  startTimeFallback?: string;
}

export interface WizardProgress {
  mustFix: ReviewIssue[];
  checks: ReviewIssue[];
  /** Setup steps the admin hasn't opened yet. */
  unopened: WizardStepId[];
  /** Setup steps flagged for another look after an upstream change. */
  toReview: WizardStepId[];
  /** Nothing blocks publishing. */
  ready: boolean;
  /** "2 issues to fix and 1 step to review", or empty when ready. */
  blockerText: string;
}

const ALL_STEPS = new Set([1, 2, 3, 4, 5, 6, 7]);

/**
 * A screen that keeps its own form (the rebuilt ones, from Offer rules on) saves itself: it
 * tells the wizard how, and the footer's "Save & continue" asks it.
 */
export interface SelfSavingScreen {
  /** Checks and saves what the screen holds. Answers whether the wizard may go on. */
  save: () => Promise<boolean>;
}

/** The API writes a setup step of the old wizard makes, keyed by what each one sends. */
type WriteKind = 'basics' | 'schedule' | 'preRules' | 'postRules';

const ALL_WRITES: WriteKind[] = ['basics', 'schedule', 'preRules', 'postRules'];

const WRITE_INPUT: Record<WriteKind, (state: WizardState, drafts: PendingSteps) => string> = {
  basics: (state) => JSON.stringify(state.basics),
  schedule: (state) => JSON.stringify(schedulePayload(state)),
  // Policies plus the phase's draft steps; saved steps change through the step editor.
  preRules: (state, drafts) =>
    JSON.stringify([
      buildPreAuctionPolicies(state),
      drafts.PRE_AUCTION.map((step) => step.request),
    ]),
  postRules: (state, drafts) =>
    JSON.stringify([
      buildPostAuctionPolicies(state),
      drafts.POST_AUCTION.map((step) => step.request),
    ]),
};

const STEP_WRITES: Record<number, WriteKind[]> = {
  1: ['basics'],
  // Offer rules saves itself (`SelfSavingScreen`).
  2: [],
  3: ['schedule'],
  4: ['preRules'],
  5: ['postRules'],
};

const snapshotWrites = (
  state: WizardState,
  kinds: WriteKind[],
  drafts: PendingSteps = EMPTY_PENDING_STEPS,
) => Object.fromEntries(kinds.map((kind) => [kind, WRITE_INPUT[kind](state, drafts)]));

export function useAuctionWizardController(config: AuctionWizardConfig) {
  const router = useRouter();
  const { mode } = config;

  const [typed, setState] = useState(config.initialState);
  const [auctionId, setAuctionId] = useState(config.auctionId);
  const [step, setStep] = useState(config.initialStep ?? 1);
  // An existing auction has been through every step already.
  const [visited, setVisited] = useState<ReadonlySet<number>>(() =>
    mode === 'edit' ? ALL_STEPS : new Set([config.initialStep ?? 1]),
  );
  const [reviewFlags, setReviewFlags] = useState<ReviewFlags>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  // What the backend holds of the auction: its status, its version and its setup summary. The
  // wizard's frame reads it directly; the old screens get what they read through this hook.
  const setup = useAuctionSetupIfCreated();
  const published = setup?.frozen ?? false;
  const publishedAt: string | null = null;
  // The Offer rules screen keeps its own form. What the old readers take for the offer rules
  // (the summary at the side, the review, the list of issues) is what the auction has saved.
  const savedAuction = setup?.auction;
  const savedOffer = useMemo(() => {
    if (!savedAuction) return null;
    const policies = (savedAuction.policies ?? []) as unknown as PolicyItemRQ[];
    return mapAuctionToWizardState(savedAuction as unknown as AuctionVM, policies).state.offer;
  }, [savedAuction]);
  const state = useMemo(
    () => (savedOffer ? { ...typed, offer: savedOffer } : typed),
    [typed, savedOffer],
  );

  const selfSavingScreens = useRef(new Map<number, SelfSavingScreen>());
  const [unsavedScreens, setUnsavedScreens] = useState<ReadonlySet<number>>(new Set());
  /** A screen with its own form tells how it is saved; `null` when it is gone. */
  const registerScreen = useCallback((target: number, screen: SelfSavingScreen | null) => {
    if (screen) selfSavingScreens.current.set(target, screen);
    else selfSavingScreens.current.delete(target);
  }, []);
  /** A screen with its own form tells whether it holds something that is not saved. */
  const setScreenUnsaved = useCallback((target: number, unsaved: boolean) => {
    setUnsavedScreens((before) => {
      if (before.has(target) === unsaved) return before;
      const after = new Set(before);
      if (unsaved) after.add(target);
      else after.delete(target);
      return after;
    });
  }, []);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  // The review (T20-21) still reads the summary in the old client's type.
  const setupSummary = {
    summary: (setup?.summary ?? null) as unknown as LegacySetupSummary | null,
    loading: Boolean(setup) && !setup?.summary && !setup?.summaryFailed,
    error: setup?.summaryFailed ?? false,
  };
  const [busy, setBusy] = useState<'step' | 'save' | 'publish' | null>(null);
  // What the backend holds of the Basics screen: a save sends what differs from it.
  const savedBasics = useRef(config.initialState.basics);
  const [workflowCount, setWorkflowCount] = useState(config.workflowCounts?.pre ?? 0);
  const [postWorkflowCount, setPostWorkflowCount] = useState(config.workflowCounts?.post ?? 0);
  const [inviteStats, setInviteStats] = useState<InviteStats | null>(null);

  const persistence = useWizardPersistence({
    initialAuctionId: config.auctionId,
    // The edit route passes the saved start time only when a schedule exists.
    scheduled: mode === 'edit' && Boolean(config.startTimeFallback),
    onCreated: setAuctionId,
    // The saves of the old screens that are on the current API: the update sends the wizard's version.
    updateBasics: setup
      ? async (basics) => {
          const hadReserve = savedBasics.current.reserveEnabled;
          const change = basicsChangeSince(savedBasics.current, basics);
          if (change) {
            await setup.save((ifMatch) => updateAuction(api, setup.auctionId, change, ifMatch));
            // The reserve is a write of its own: until it is through, the saved one stands.
            savedBasics.current = { ...basics, reserveEnabled: hadReserve };
          }
          // After the auction's own change: the reserve is a margin on the opening price just saved.
          if (hadReserve || basics.reserveEnabled) {
            await saveReservePrice(setup.save, setup.auctionId, basics);
          }
          savedBasics.current = basics;
        }
      : undefined,
  });

  /** A new auction exists from its first save: its setup goes on where its version is read. */
  const openCreated = (id: string, atStep: number) => {
    router.replace(`${ROUTES.admin}/auctions/${id}/edit?step=${atStep}`);
  };

  // Participation and Award are each saved whole by one setup call. Until a
  // phase's call is made, its workflow steps are drafts kept here.
  const [pendingSteps, setPendingSteps] = useState<PendingSteps>(EMPTY_PENDING_STEPS);
  const [phaseSaved, setPhaseSaved] = useState<Record<WorkflowStepPhase, boolean>>(() => {
    const policies = config.savedPolicies ?? [];
    return {
      PRE_AUCTION: (config.workflowCounts?.pre ?? 0) > 0 || policies.some(isParticipationPolicy),
      POST_AUCTION: (config.workflowCounts?.post ?? 0) > 0 || policies.some(isClearingPolicy),
    };
  });
  /** Drafts as they stand once `saved` phases are stored (theirs are dropped). */
  const draftsAfter = (saved: Partial<Record<WorkflowStepPhase, boolean>>): PendingSteps => ({
    PRE_AUCTION: saved.PRE_AUCTION ? [] : pendingSteps.PRE_AUCTION,
    POST_AUCTION: saved.POST_AUCTION ? [] : pendingSteps.POST_AUCTION,
  });
  const markPhasesSaved = (saved: Partial<Record<WorkflowStepPhase, boolean>>) => {
    if (!saved.PRE_AUCTION && !saved.POST_AUCTION) return;
    setPhaseSaved((prev) => ({
      PRE_AUCTION: prev.PRE_AUCTION || Boolean(saved.PRE_AUCTION),
      POST_AUCTION: prev.POST_AUCTION || Boolean(saved.POST_AUCTION),
    }));
    setPendingSteps(draftsAfter(saved));
  };
  const workflowDrafts = useMemo<WorkflowDrafts>(
    () => ({
      draft: { PRE_AUCTION: !phaseSaved.PRE_AUCTION, POST_AUCTION: !phaseSaved.POST_AUCTION },
      steps: pendingSteps,
      onChange: setPendingSteps,
    }),
    [phaseSaved, pendingSteps],
  );

  // What each write last sent, so Next can skip the save when nothing changed
  // (e.g. the admin went back a step just to look). An existing auction starts
  // out matching what was loaded.
  const savedWrites = useRef<Partial<Record<WriteKind, string>>>(
    mode === 'edit' ? snapshotWrites(config.initialState, ALL_WRITES) : {},
  );
  // What the form held when it opened, so Cancel can tell whether anything
  // changed on a new auction that hasn't been saved yet.
  const initialWrites = useRef(snapshotWrites(config.initialState, ALL_WRITES));
  const recordSaved = (saved: WizardState, kinds: WriteKind[], drafts = pendingSteps) => {
    Object.assign(savedWrites.current, snapshotWrites(saved, kinds, drafts));
  };
  const pendingWrites = (target: number) =>
    (STEP_WRITES[target] ?? []).filter(
      (kind) =>
        !(kind === 'schedule' && !schedulePayload(state)) &&
        savedWrites.current[kind] !== WRITE_INPUT[kind](state, pendingSteps),
    );

  /** Edits (including drafted workflow steps) not yet sent to the server. */
  const hasUnsavedChanges =
    !published &&
    (unsavedScreens.size > 0 ||
      ALL_WRITES.some((kind) => {
        const baseline = savedWrites.current[kind] ?? initialWrites.current[kind];
        return baseline !== WRITE_INPUT[kind](state, pendingSteps);
      }));

  /** Setup steps whose current settings differ from what the server has, so
   *  the step rail says "Not saved" instead of "Done". */
  const unsavedSteps: ReadonlySet<number> = published
    ? new Set()
    : new Set(SETUP_STEPS.filter((id) => unsavedScreens.has(id) || pendingWrites(id).length > 0));

  // Warn before the tab closes or reloads with edits that would be lost.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers need returnValue set to show the prompt.
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  // Problems in the saved workflow steps (e.g. a payment with no Bank details
  // before it). Loaded here on every step change so the rail is always right,
  // and pushed straight in by Participation and Award after each change.
  const [workflowIssues, setWorkflowIssues] = useState<ReviewIssue[]>([]);
  const draftsRef = useRef(workflowDrafts);
  draftsRef.current = workflowDrafts;
  useEffect(() => {
    if (!auctionId) return;
    let active = true;
    auctionsApi
      .getAuctionWorkflow(auctionId)
      .then((steps) => {
        if (!active) return;
        const sorted = [...steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        // Draft phases are checked as drafted, not as saved (they have nothing saved).
        const { draft, steps: pending } = draftsRef.current;
        setWorkflowIssues(
          collectWorkflowIssues([
            ...(draft.PRE_AUCTION
              ? pending.PRE_AUCTION
              : sorted.filter((item) => !isPostStep(item))),
            ...(draft.POST_AUCTION ? pending.POST_AUCTION : sorted.filter(isPostStep)),
          ]),
        );
      })
      .catch(() => {
        // Keep the last known issues; the step screens show load errors themselves.
      });
    return () => {
      active = false;
    };
  }, [auctionId, step]);

  const issues = useMemo(
    () => [...collectIssues(state, { published }), ...(published ? [] : workflowIssues)],
    [state, published, workflowIssues],
  );

  const progress = useMemo<WizardProgress>(() => {
    const mustFix = issues.filter((issue) => issue.severity === 'must-fix');
    const checks = issues.filter((issue) => issue.severity === 'check');
    const unopened = SETUP_STEPS.filter((id) => !visited.has(id));
    const toReview = SETUP_STEPS.filter((id) => visited.has(id) && reviewFlags[id]);
    return {
      mustFix,
      checks,
      unopened,
      toReview,
      ready: !mustFix.length && !unopened.length && !toReview.length,
      blockerText: blockerSummary({
        mustFix: mustFix.length,
        unopened: unopened.length,
        toReview: toReview.length,
      }),
    };
  }, [issues, visited, reviewFlags]);

  /** Publishing locks the rules as version 1: setup steps become read-only. */
  const locked = published && isSetupStep(step);
  const isPrivate = state.basics.accessibility === 'PRIVATE';

  // ---------- editing

  const patch = <K extends keyof WizardState>(key: K, value: Partial<WizardState[K]>) => {
    setErrors({});
    setState((prev) => ({ ...prev, [key]: { ...prev[key], ...value } }));
  };

  const patchBasics = (value: Partial<BasicsState>) => {
    if (value.preset !== undefined && value.preset !== state.basics.preset) {
      const { preset, ...rest } = value;
      setErrors({});
      setState((prev) =>
        applyPreset({ ...prev, basics: { ...prev.basics, ...rest } }, preset ?? 'none'),
      );
      if (preset !== 'none') {
        setReviewFlags((flags) => flagDependents(flags, 'preset', visited, step));
      }
      return;
    }
    if (value.direction && value.direction !== state.basics.direction) {
      setReviewFlags((flags) => flagDependents(flags, 'direction', visited, step));
    }
    patch('basics', value);
  };

  const patchSchedule = (value: Partial<ScheduleState>) => patch('schedule', value);
  const patchParticipation = (value: Partial<ParticipationState>) => patch('participation', value);
  const patchAward = (value: Partial<AwardState>) => patch('award', value);

  const markReviewed = (target: number) =>
    setReviewFlags((flags) => {
      const next = { ...flags };
      delete next[target as WizardStepId];
      return next;
    });

  // ---------- navigation

  /**
   * An upload or a delete of one of the auction's files counts as a change of the setup, and of
   * two changes sent at the same moment the backend can refuse one. So nothing is saved or
   * published, and the screen with the files is not left, until the file is through.
   */
  const filesChanging = setup?.filesChanging ?? false;
  const waitsForFiles = () => {
    if (!filesChanging) return false;
    toast.info('Wait until the files are uploaded or deleted.');
    return true;
  };

  const goToStep = (target: number) => {
    if (waitsForFiles()) return;
    // Everything after Basics is saved on the auction, which its first save creates.
    if (target >= 2 && target <= 6 && !auctionId) {
      toast.error('Finish Basics and unit before opening this step.');
      return;
    }
    setErrors({});
    setStep(target);
    setVisited((prev) => (prev.has(target) ? prev : new Set(prev).add(target)));
  };

  const reportError = (err: unknown, fallback: string) => {
    // Changed elsewhere: the wizard's dialog asks what to do with what was typed, and says it all.
    // Frozen: the screens turn read-only, and the backend's sentence says why the save failed.
    if (isAnsweredBySetup(err)) {
      const changedElsewhere = isApiProblem(err) && err.is('resource-changed');
      if (!changedElsewhere) tellProblem(err);
      return;
    }
    if (isRoutedProblem(err)) return;
    // A refusal of the Basics save belongs on the field it is about, in the backend's sentence.
    if (isApiProblem(err)) {
      const refusal = basicsRefusalOnFields(err);
      // Someone named can no longer be: who can is read again, so the search stops offering them.
      if (isAuctioneerRefusal(err)) {
        void queryClient.invalidateQueries({ queryKey: AUCTIONEER_CANDIDATES_KEY });
      }
      // A chosen sub-category is gone from the master data: what can be chosen is read again.
      if (isSubCategoryRefusal(err)) {
        void queryClient.invalidateQueries({ queryKey: SUB_CATEGORY_CHOICES_KEY });
      }
      setErrors({ ...refusal.errors, ...(refusal.allShown ? {} : { general: err.detail }) });
      // Said on its fields, the screen brings the first into view. What has no field is said here.
      if (!refusal.allShown) toast.error(err.detail);
      return;
    }
    const parsed = parseApiError(err);
    // The summary names every violation, e.g. "Sub categories must not be empty."
    const message = parsed.summary || fallback;
    setErrors({ ...parsed.fieldErrors, general: message });
    toast.error(message);
  };

  /** Validates and saves the current setup step, then opens the next one. */
  const goNext = async () => {
    if (waitsForFiles()) return;
    const next = step + 1;
    if (!isSetupStep(step) || locked) {
      goToStep(next);
      return;
    }
    const selfSaving = selfSavingScreens.current.get(step);
    if (selfSaving) {
      setBusy('step');
      // The screen shows what is wrong itself, at its fields.
      const saved = await selfSaving.save().finally(() => setBusy(null));
      if (!saved) return;
      setSavedAt(new Date());
      markReviewed(step);
      goToStep(next);
      return;
    }
    const stepErrors = validateStep(step, state, {
      published,
      savedBasics: setup ? savedBasics.current : undefined,
    });
    if (Object.keys(stepErrors).length) {
      setErrors(stepErrors);
      // The Basics screen says each of these at its field and puts the cursor in the first. A
      // toast would say nothing more, and it lands on the save button (shared change 6).
      if (step !== 1) toast.error(`${STEP_LABELS[step]} still needs attention.`);
      return;
    }

    const writes = pendingWrites(step);
    if (!writes.length) {
      // Already saved as it is: move on without another round trip.
      markReviewed(step);
      goToStep(next);
      return;
    }

    setBusy('step');
    try {
      if (writes.includes('basics')) {
        const id = await persistence.persistBasics(state);
        if (!setup) {
          recordSaved(state, ['basics']);
          // No toast: the wizard goes on to the next screen, and a toast lies over its
          // "Save & continue" for as long as the pointer rests there.
          openCreated(id, next);
          return;
        }
      }
      if (writes.includes('schedule')) await persistence.persistSchedule(state);
      const savedPhases: Partial<Record<WorkflowStepPhase, boolean>> = {};
      if (writes.includes('preRules')) {
        savedPhases.PRE_AUCTION = await persistence.persistPreAuctionRules(
          state,
          pendingSteps.PRE_AUCTION,
        );
      }
      if (writes.includes('postRules')) {
        savedPhases.POST_AUCTION = await persistence.persistPostAuctionRules(
          state,
          pendingSteps.POST_AUCTION,
        );
      }
      recordSaved(state, writes, draftsAfter(savedPhases));
      markPhasesSaved(savedPhases);
      setSavedAt(new Date());
      markReviewed(step);
      goToStep(next);
    } catch (err) {
      reportError(err, `Could not save ${STEP_LABELS[step]}.`);
    } finally {
      setBusy(null);
    }
  };

  const goBack = () => goToStep(Math.max(1, step - 1));

  // ---------- saving and publishing

  const saveDraft = async () => {
    if (waitsForFiles()) return;
    if (!state.basics.title.trim()) {
      setErrors({ title: 'Title is required.' });
      goToStep(1);
      toast.error('Add a title before saving.');
      return;
    }
    const basicsErrors = validateStep(1, state, {
      savedBasics: setup ? savedBasics.current : undefined,
    });
    if (!auctionId && (basicsErrors.items || basicsErrors.openingPrice)) {
      toast.error('Add a listing and an opening price before saving a draft.');
      return;
    }
    if (Object.keys(basicsErrors).length) {
      setErrors(basicsErrors);
      goToStep(1);
      toast.error(`${STEP_LABELS[1]} still needs attention.`);
      return;
    }
    setBusy('save');
    try {
      const saved: WriteKind[] = ['basics'];
      const id = await persistence.persistBasics(state);
      if (!setup) {
        // The other screens are saved on the auction's own page, with its version.
        recordSaved(state, saved);
        toast.success('Draft created.');
        openCreated(id, step);
        return;
      }
      // The Offer rules screen saves itself; the schedule needs its rules to be there.
      const offerRulesSaved = Boolean(setup.auction.protocol);
      // The schedule needs saved offer rules and open bidding, and is set once.
      if (
        offerRulesSaved &&
        state.offer.mechanism === 'OPEN' &&
        !persistence.isScheduled() &&
        !Object.keys(validateStep(3, state)).length &&
        schedulePayload(state)
      ) {
        await persistence.persistSchedule(state);
        saved.push('schedule');
      }
      // Participation and Award go in when they're valid and changed since the
      // last save. Award's first save needs the winner's payment step (the API
      // takes it whole), so until there is one it stays a draft.
      const savedPhases: Partial<Record<WorkflowStepPhase, boolean>> = {};
      if (
        !Object.keys(validateStep(4, state)).length &&
        savedWrites.current.preRules !== WRITE_INPUT.preRules(state, pendingSteps)
      ) {
        savedPhases.PRE_AUCTION = await persistence.persistPreAuctionRules(
          state,
          pendingSteps.PRE_AUCTION,
        );
        saved.push('preRules');
      }
      const awardReady =
        phaseSaved.POST_AUCTION ||
        pendingSteps.POST_AUCTION.some((item) => resolveStr(item.type) === 'PAYMENT_STEP');
      if (
        awardReady &&
        !Object.keys(validateStep(5, state)).length &&
        savedWrites.current.postRules !== WRITE_INPUT.postRules(state, pendingSteps)
      ) {
        savedPhases.POST_AUCTION = await persistence.persistPostAuctionRules(
          state,
          pendingSteps.POST_AUCTION,
        );
        saved.push('postRules');
      }
      recordSaved(state, saved, draftsAfter(savedPhases));
      markPhasesSaved(savedPhases);
      setSavedAt(new Date());
      toast.success(mode === 'edit' ? 'Changes saved.' : 'Draft saved.');
    } catch (err) {
      reportError(err, 'Could not save the auction.');
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    if (published || waitsForFiles()) return;
    const { mustFix, unopened, toReview } = progress;
    if (mustFix.length) {
      const first = mustFix[0]!;
      goToStep(first.goto);
      toast.error(first.message);
      return;
    }
    if (unopened.length || toReview.length) {
      const target = (unopened[0] ?? toReview[0])!;
      goToStep(target);
      toast.error(
        unopened.length
          ? `Open ${STEP_LABELS[target]} before publishing.`
          : `Review ${STEP_LABELS[target]} before publishing.`,
      );
      return;
    }

    setBusy('publish');
    setErrors({});
    try {
      const savedPhases = await persistence.publish(state, pendingSteps);
      const phases = { PRE_AUCTION: savedPhases.pre, POST_AUCTION: savedPhases.post };
      recordSaved(state, ALL_WRITES, draftsAfter(phases));
      markPhasesSaved(phases);
      void queryClient.invalidateQueries({ queryKey: auctionQueries.all });
      setSavedAt(new Date());
      toast.success('Auction published.');
      if (isPrivate) goToStep(7);
    } catch (err) {
      reportError(err, 'Could not publish the auction.');
    } finally {
      setBusy(null);
    }
  };

  const exit = () => router.push('/admin/auctions');
  const finish = () =>
    router.push(auctionId ? `/admin/auctions/${auctionId}/view` : '/admin/auctions');

  return {
    mode,
    auctionId,
    state,
    step,
    visited,
    reviewFlags,
    errors,
    issues,
    progress,
    published,
    publishedAt,
    locked,
    isPrivate,
    savedAt,
    // The footer's buttons wait for a file as they wait for a save.
    busy: busy ?? (filesChanging ? ('files' as const) : null),
    workflowCount,
    postWorkflowCount,
    inviteStats,
    workflowDrafts,
    setupSummary,
    unitNotice:
      config.unit && !config.unit.supported && config.unit.rawType
        ? config.unit.rawType.replace(/_/g, ' ').toLowerCase()
        : null,
    startTime: state.schedule.startTime || config.startTimeFallback || '',
    patchBasics,
    patchSchedule,
    patchParticipation,
    patchAward,
    markReviewed,
    goToStep,
    goNext,
    hasUnsavedChanges,
    unsavedSteps,
    registerScreen,
    setScreenUnsaved,
    goBack,
    saveDraft,
    publish,
    exit,
    finish,
    // React state setters are stable, so children can list them as effect deps.
    setWorkflowCount,
    setPostWorkflowCount,
    setInviteStats,
    setWorkflowIssues,
  };
}

export type AuctionWizardContextValue = ReturnType<typeof useAuctionWizardController>;
