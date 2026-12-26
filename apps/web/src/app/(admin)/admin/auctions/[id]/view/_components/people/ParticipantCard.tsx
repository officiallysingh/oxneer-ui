import type { Participant, Step } from '@oxneer/api';

import type { RowActions } from '../../_hooks/useParticipantRowActions';
import { InvitationStatus } from './InvitationStatus';
import { ParticipantActions } from './ParticipantActions';
import { ParticipantContact } from './ParticipantContact';
import { ParticipantIdentity } from './ParticipantIdentity';
import { OfferEligibility, StepsProgress } from './ParticipantProgress';

interface ParticipantCardProps {
  participant: Participant;
  steps: readonly Step[] | undefined;
  /** Undefined where no participant can have an action. */
  rowActions?: RowActions;
}

/** A participant on a phone: what a row of the table says. */
export function ParticipantCard({ participant, steps, rowActions }: ParticipantCardProps) {
  return (
    <article className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <ParticipantIdentity participant={participant} />
        {rowActions && (
          <ParticipantActions participant={participant} variant="card" {...rowActions} />
        )}
      </div>
      <ParticipantContact participant={participant} />
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t border-border pt-2.5">
        <InvitationStatus participant={participant} />
        <div className="flex flex-col items-start gap-1">
          <OfferEligibility participant={participant} steps={steps} />
          <StepsProgress participant={participant} />
        </div>
      </div>
    </article>
  );
}
