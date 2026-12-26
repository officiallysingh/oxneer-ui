'use client';

/**
 * The setup of one auction as the backend holds it, for every screen of the wizard.
 *
 * The backend keeps one version for the whole setup, raised by every save of any screen. So the
 * wizard holds one version too, and the rule of `useVersionedEdit` applies to it: **the version
 * the wizard sends advances only by its own save or by a reload the person asked for.** A read
 * in the background shows what is saved now, and never moves the version. So a colleague's
 * change is never overwritten: the next save is answered 409 `resource-changed`, and the wizard
 * asks what to do with what was typed.
 */
import {
  isApiProblem,
  type Auction,
  type AuctionSetupSummary,
  type AuctionStatusName,
  type Versioned,
  type Written,
} from '@oxneer/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';

import { statusNameOf } from '@/lib/auction/status';
import { tellProblem } from '@/lib/forms/show-problem';

import { followsDirectly } from '../_lib/wizard/setupVersion';
import { savedLinesOf } from '../_lib/wizard/saved-lines';
import { auctionQueries } from './auctionQueries';
import { auctionSetupQueries } from './auctionSetupQueries';

/** The refusal of every setup change once the auction is published. */
const SETUP_FROZEN = 'auction-setup-frozen';

/** What the person wants done with what they typed, after a save was refused as changed elsewhere. */
export type Typed = 'keep' | 'discard';

export interface AuctionSetup {
  auctionId: string;
  /** The auction as last read. It follows the backend: after a save, and in the background. */
  auction: Auction;
  status: AuctionStatusName;
  /** The setup can no longer be changed: the auction is published, or over. Every screen is read-only. */
  frozen: boolean;
  /** What each screen holds and lacks, and whether the auction can be published. Read again after every save. */
  summary: AuctionSetupSummary | undefined;
  /** The summary could not be read. The screens work without it; the marks do not. */
  summaryFailed: boolean;
  /**
   * The wizard saved a change, and the auction and its summary are being read again: until both
   * are, what the summary says of a rule or a step may be what stood there before, and a rule
   * just added may not have its id yet.
   */
  readingAgain: boolean;
  /** The summary's sentence of each saved rule and step, by its id: the line it is listed with. */
  savedLines: ReadonlyMap<string, string>;
  readSummaryAgain: () => void;
  /**
   * Sends one change of the setup. `write` gets the version to send as `If-Match`; the version
   * its answer carries is the one the next change sends. Changes wait for one another, so that
   * none is sent with a version an earlier one is about to replace. A refusal is thrown to the
   * caller, who shows it; `isAnsweredBySetup` says which ones the wizard answers itself.
   */
  save: <Answer extends Written>(write: (ifMatch: string) => Promise<Answer>) => Promise<Answer>;
  /** A save is on its way. The auction's files are not changed meanwhile. */
  saving: boolean;
  /**
   * Takes the version a change answered that is not sent through `save`: an upload or a delete
   * of one of the auction's files. It takes no `If-Match`, and counts as a change of the setup.
   */
  takeVersion: (etag: string) => void;
  /** A file of the auction is on its way to or from the backend. No save is sent meanwhile. */
  filesChanging: boolean;
  setFilesChanging: (changing: boolean) => void;
  /** A save was refused because the setup changed elsewhere. Ends with `reload`. */
  conflict: boolean;
  /** The setup has a newer version than the wizard holds, and the wizard did not save it. */
  changedElsewhere: boolean;
  /**
   * Reads the auction again and takes its version, and the screens' forms take what was read
   * (`filledFrom` changes). With `discard` they start anew from it (`fill` changes); with
   * `keep` what the person typed stays on top of it, and every value they did not touch is the
   * one read: a newer version is never taken without its values.
   */
  reload: (typed: Typed) => Promise<void>;
  /** The auction the screens' forms are filled from: as opened, or as read by the last reload. */
  filledFrom: Auction;
  /** Counts the fills. A form is keyed by it, so a discarding reload starts it from the saved values. */
  fill: number;
}

/** What the wizard holds of the setup's version. */
interface Held {
  etag: string;
  /** The version the wizard's own last save replaced. The cache may show it until the next read. */
  replaced: string | null;
  filledFrom: Auction;
  fill: number;
}

/** One change of the setup: it gets the version to send as `If-Match`. */
type SetupWrite = (ifMatch: string) => Promise<Written>;

/** Whether the wizard itself answers this refusal of a save, so the screen leaves it alone. */
export function isAnsweredBySetup(error: unknown): boolean {
  if (!isApiProblem(error)) return false;
  return error.is('resource-changed') || error.code === SETUP_FROZEN;
}

export function useOpenedAuctionSetup(opened: Versioned<Auction>): AuctionSetup {
  const auctionId = opened.data.id;
  const queryClient = useQueryClient();
  const auctionOptions = auctionSetupQueries.auction(auctionId);

  const [held, setHeld] = useState<Held>(() => ({
    etag: opened.etag,
    replaced: null,
    filledFrom: opened.data,
    fill: 0,
  }));
  // The version as the next save must send it: a save that waited for another reads it here.
  const version = useRef(opened.etag);
  const lastSave = useRef<Promise<unknown>>(Promise.resolve());
  const [conflict, setConflict] = useState(false);
  const [savesOnTheWay, setSavesOnTheWay] = useState(0);
  // After a save the auction and its summary are read again: how many such reads are on their way.
  const [rereadsOnTheWay, setRereadsOnTheWay] = useState(0);
  const [filesChanging, setFilesChanging] = useState(false);

  // Sent as a mutation, so that a refusal the app answers everywhere (no access, the session
  // ended, two changes at the same moment) reaches it: the screens leave those alone.
  const { mutateAsync: sendWrite } = useMutation({
    mutationFn: (write: SetupWrite) => write(version.current),
  });

  // The page has just read it: this read only follows what happens to the auction from now on.
  const latest = useQuery({ ...auctionOptions, initialData: opened, refetchOnMount: false });
  const summary = useQuery(auctionSetupQueries.summary(auctionId));

  const readAuctionAgain = useCallback(async (): Promise<Versioned<Auction>> => {
    // A read may be on its way that began before the change the person reloads for.
    await queryClient.cancelQueries({ queryKey: auctionOptions.queryKey, exact: true });
    return queryClient.fetchQuery({ ...auctionOptions, staleTime: 0 });
    // The options are the same for the same auction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, auctionId]);

  /** The wizard's own change answered this version: it is the one the next change sends. */
  const advanceTo = useCallback(
    (next: string) => {
      const replaced = version.current;
      version.current = next;
      setHeld((before) => ({ ...before, etag: next, replaced }));
      // Until the auction is read again the last read says the version this change replaced, or an
      // older one after two changes in a row: that is no change made elsewhere.
      queryClient.setQueryData(auctionOptions.queryKey, (read) => read && { ...read, etag: next });
    },
    // The options are the same for the same auction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, auctionId],
  );

  const save = useCallback<AuctionSetup['save']>(
    <Answer extends Written>(write: (ifMatch: string) => Promise<Answer>) => {
      const send = async () => {
        try {
          // The mutation answers what this write answers.
          const answer = (await sendWrite(write)) as Answer;
          // A call that answers no version still raised it: the next read tells which.
          advanceTo(answer.etag ?? (await readAuctionAgain()).etag);
          return answer;
        } catch (error) {
          if (isApiProblem(error) && error.is('resource-changed')) setConflict(true);
          throw error;
        } finally {
          setSavesOnTheWay((count) => count - 1);
          // After a save and after a refusal: the list, the summary and this auction are read again.
          setRereadsOnTheWay((count) => count + 1);
          void queryClient
            .invalidateQueries({ queryKey: auctionQueries.all })
            .finally(() => setRereadsOnTheWay((count) => count - 1));
        }
      };
      setSavesOnTheWay((count) => count + 1);
      const sending = lastSave.current.then(send, send);
      lastSave.current = sending.catch(() => undefined);
      return sending;
    },
    [queryClient, readAuctionAgain, advanceTo, sendWrite],
  );

  const takeVersion = useCallback(
    (etag: string) => {
      // After a change made elsewhere the wizard keeps its version: the read below then tells
      // "changed elsewhere", and the next save is refused and asks, as after any such change.
      if (followsDirectly(version.current, etag)) advanceTo(etag);
      void queryClient.invalidateQueries({ queryKey: auctionOptions.queryKey, exact: true });
    },
    // The options are the same for the same auction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, advanceTo, auctionId],
  );

  const reload = useCallback(
    async (typed: Typed) => {
      try {
        const read = await readAuctionAgain();
        version.current = read.etag;
        setHeld((before) => ({
          etag: read.etag,
          replaced: null,
          filledFrom: read.data,
          fill: typed === 'discard' ? before.fill + 1 : before.fill,
        }));
        setConflict(false);
        void queryClient.invalidateQueries({ queryKey: auctionSetupQueries.of(auctionId) });
      } catch (error) {
        tellProblem(error);
      }
    },
    [queryClient, readAuctionAgain, auctionId],
  );

  const auction = latest.data.data;
  const latestEtag = latest.data.etag;
  const savedLines = useMemo(() => savedLinesOf(summary.data), [summary.data]);

  return {
    auctionId,
    auction,
    status: statusNameOf(auction.status),
    frozen: auction.updateAllowed === false,
    summary: summary.data,
    summaryFailed: summary.isError,
    readingAgain: rereadsOnTheWay > 0,
    savedLines,
    readSummaryAgain: () => void summary.refetch(),
    save,
    saving: savesOnTheWay > 0,
    takeVersion,
    filesChanging,
    setFilesChanging,
    conflict,
    changedElsewhere: !conflict && latestEtag !== held.etag && latestEtag !== held.replaced,
    reload,
    filledFrom: held.filledFrom,
    fill: held.fill,
  };
}
