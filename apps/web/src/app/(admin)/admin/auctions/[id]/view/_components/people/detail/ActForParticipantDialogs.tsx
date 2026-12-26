'use client';

import type { Auction } from '@oxneer/api';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import { TypeToConfirmDialog } from '@/components/common/admin/TypeToConfirmDialog';

import type { ActForParticipant } from '../../../_hooks/useActForParticipant';
import {
  actQuestionOf,
  defaultQuestionOf,
  entryDialogOf,
  entryKindOf,
} from '../../../_lib/act-for-participant';
import { displayNameOf } from '../../../_lib/people';
import { AccountEntry } from './act/AccountEntry';
import { AnswersEntry } from './act/AnswersEntry';
import { PaymentEntry } from './act/PaymentEntry';

interface ActForParticipantDialogsProps {
  auction: Auction;
  acting: ActForParticipant;
}

const ENTRY = { form: AnswersEntry, account: AccountEntry, payment: PaymentEntry };

/**
 * What the auctioneer's own work on a step asks before it is done: the fields of the step's kind
 * to complete or change it, a plain question before a skip and before held money is taken or
 * declined, and the auction's title typed before the auction is ended over a missed step.
 */
export function ActForParticipantDialogs({ auction, acting }: ActForParticipantDialogsProps) {
  const asked = acting.askedAbout;
  if (!asked) return null;

  const { action, participant, step } = asked;
  const who = displayNameOf(participant);

  if (action === 'complete' || action === 'change') {
    const kind = entryKindOf(step);
    if (!kind) return null;
    const Entry = ENTRY[kind];
    return (
      <Entry
        key={`${action}-${step.stepId}`}
        auction={auction}
        asked={asked}
        words={entryDialogOf(action, step, who)}
        acting={acting}
      />
    );
  }

  if (action === 'declareDefault') {
    const question = defaultQuestionOf(step, who);
    return (
      <TypeToConfirmDialog
        open
        title={question.title}
        description={question.description}
        confirmText={auction.title ?? ''}
        confirmLabel="End auction"
        onCancel={acting.close}
        onConfirm={acting.endAuction}
      />
    );
  }

  const question = actQuestionOf(action, step, who);
  return (
    <ConfirmDialog
      open
      tone={question.tone}
      title={question.title}
      description={question.description}
      confirmLabel={question.confirmLabel}
      onConfirm={() => void acting.answer()}
      onCancel={acting.close}
    />
  );
}
