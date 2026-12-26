import type { Participant } from '@oxneer/api';

/**
 * Email and mobile number: those of the account as it is now, or what the person was invited at.
 * Of a deleted account they are what it had last, and may be another person's by now.
 */
export function ParticipantContact({ participant }: { participant: Participant }) {
  const { emailId, mobileNo, userDeleted } = participant;
  if (!emailId && !mobileNo) return <span className="text-muted-foreground">—</span>;

  return (
    <div data-slot="participant-contact" className="flex min-w-0 flex-col gap-0.5">
      {emailId && <span className="truncate text-sm text-foreground">{emailId}</span>}
      {mobileNo && <span className="text-[13px] text-muted-foreground">{mobileNo}</span>}
      {userDeleted && <span className="text-xs text-muted-foreground">Last known</span>}
    </div>
  );
}
