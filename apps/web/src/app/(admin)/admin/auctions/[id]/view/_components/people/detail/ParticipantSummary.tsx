import type { Participant, Step } from '@oxneer/api';

import { whyNotTakingPart } from '../../../_lib/people';
import { InvitationStatus } from '../InvitationStatus';
import { ParticipantContact } from '../ParticipantContact';
import { OfferEligibility, StepsProgress } from '../ParticipantProgress';
import { EvidenceFacts, Fact } from './EvidenceFacts';

interface ParticipantSummaryProps {
  participant: Participant;
  /** The auction's steps; undefined where the viewer may not read them. */
  setupSteps: readonly Step[] | undefined;
}

/** How to reach the participant, where their invitation stands and whether they may make offers. */
export function ParticipantSummary({ participant, setupSteps }: ParticipantSummaryProps) {
  const takesPart = whyNotTakingPart(participant) === null;

  return (
    <section data-slot="participant-summary" aria-label="About the participant">
      <EvidenceFacts>
        <Fact label="Contact">
          <ParticipantContact participant={participant} />
        </Fact>
        <Fact label="Invitation">
          <InvitationStatus participant={participant} />
        </Fact>
        <Fact label="Offers">
          <OfferEligibility participant={participant} steps={setupSteps} />
        </Fact>
        {takesPart && (
          <Fact label="Steps">
            <StepsProgress participant={participant} />
          </Fact>
        )}
      </EvidenceFacts>
    </section>
  );
}
