/**
 * What the view reads about the participants of an auction. Every key starts with the view's own
 * (`auctionViewQueries.of`), so a change to the auction's people is read again with the view.
 */
import {
  filesOfParticipantStep,
  getAuctionResult,
  getBankAccountOf,
  getParticipant,
  getStepFormAnswers,
  listAuctionSteps,
  listBankAccountsOf,
  listFiles,
  listParticipants,
  type ParticipantQuery,
} from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

import { settlementReadInterval } from '../_lib/participant-detail';

/**
 * Participants move while the auction does: they accept, submit a step, get revoked
 * (`participantsStillMove`). Once nothing of it changes the list is read once, and once more
 * when the status turns (`useParticipantsFollowStatus`).
 */
function intervalWhile(canStillChange: boolean): number | false {
  return canStillChange ? POLL.adminList : false;
}

export const participantQueries = {
  /** Everything read about the auction's participants: what a change to one of them invalidates. */
  all: (auctionId: string) => ['auctions', 'view', auctionId, 'participants'] as const,
  /** One page of the list. While another page or filter loads, the rows before stay on the screen. */
  list: (auctionId: string, query: ParticipantQuery, canStillChange: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'list', query] as const,
      queryFn: () => listParticipants(api, auctionId, query),
      placeholderData: keepPreviousData,
      refetchInterval: intervalWhile(canStillChange),
    }),
  /** How many participants the filters match. The backend counts; one is asked for, not shown. */
  count: (auctionId: string, filters: ParticipantQuery, canStillChange: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'count', filters] as const,
      queryFn: async () => {
        const page = await listParticipants(api, auctionId, { ...filters, page: 0, size: 1 });
        return page.page.totalRecords;
      },
      refetchInterval: intervalWhile(canStillChange),
    }),
  /** One participant with every step's progress: what the detail shows. Read again like the list. */
  one: (auctionId: string, participantId: string, canStillChange: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'one', participantId] as const,
      queryFn: () => getParticipant(api, auctionId, participantId),
      refetchInterval: intervalWhile(canStillChange),
    }),
  /**
   * The answers a participant gave to a step's form. `asOf` is when the step last changed, so
   * that answers given again are read again.
   */
  formAnswers: (auctionId: string, participantId: string, stepId: string, asOf: string | null) =>
    queryOptions({
      queryKey: [
        'auctions',
        'view',
        auctionId,
        'participants',
        'one',
        participantId,
        'form',
        stepId,
        asOf,
      ] as const,
      queryFn: () => getStepFormAnswers(api, auctionId, participantId, stepId),
    }),
  /** Every reading of a step's files, whenever it was made: what an upload or a delete reads again. */
  stepFilesOf: (auctionId: string, participantId: string, stepId: string) =>
    ['auctions', 'view', auctionId, 'participants', 'one', participantId, 'files', stepId] as const,
  /** Every file uploaded for one step of a participant, oldest first. */
  stepFiles: (auctionId: string, participantId: string, stepId: string, asOf: string | null) =>
    queryOptions({
      queryKey: [
        'auctions',
        'view',
        auctionId,
        'participants',
        'one',
        participantId,
        'files',
        stepId,
        asOf,
      ] as const,
      queryFn: () => listFiles(api, filesOfParticipantStep(auctionId, participantId, stepId)),
    }),
  /**
   * The refund account as the participant's profile has it now, for its cancelled cheque. Asked
   * for each time the cheque is opened: the participant may change or delete the account.
   */
  bankAccount: (auctionId: string, username: string, bankDetailId: string) =>
    queryOptions({
      queryKey: [
        'auctions',
        'view',
        auctionId,
        'participants',
        'bank-account',
        username,
        bankDetailId,
      ] as const,
      queryFn: () => getBankAccountOf(api, username, bankDetailId),
      // Nothing of an earlier opening is shown first: it may be the account before a change.
      staleTime: 0,
      gcTime: 0,
      retry: false,
    }),
  /**
   * The accounts a participant saved in their profile: what a refund account is chosen from in
   * their place. Read anew at each opening, since they add and delete accounts themselves.
   */
  accountsOf: (auctionId: string, username: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'bank-accounts', username] as const,
      queryFn: () => listBankAccountsOf(api, username),
      staleTime: 0,
      gcTime: 0,
      retry: false,
    }),
  /**
   * The auction's result, for what it says of the winners' steps: when each is due and whether it
   * was missed. Read again slowly, and just after a deadline, which is when a step turns to
   * missed. The key is the view's, so a change of a winner's step reads it again.
   */
  result: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'result'] as const,
      queryFn: () => getAuctionResult(api, auctionId),
      refetchInterval: (read) =>
        settlementReadInterval(read.state.data, Date.now(), POLL.auctionView),
    }),
  /**
   * The steps of the auction: their names, and which must be done before the start. The setup is
   * frozen at publishing, so from then on it is read once. Before that a colleague still changes
   * it (the history reads it on a draft), so what was read then is kept apart and read anew.
   */
  steps: (auctionId: string, isFrozen: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'steps', isFrozen ? 'frozen' : 'draft'] as const,
      queryFn: () => listAuctionSteps(api, auctionId),
      staleTime: isFrozen ? Infinity : 0,
    }),
};
